"""Fictional app/Graph adapters. Genuine SDK errors tested with fake connect."""
import asyncio
import contextlib
from datetime import datetime, timezone, timedelta
import hashlib
import hmac
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import dashboard_cat_renewal_state as state_module
from dashboard_cat_renewal_state import Journal, StateBlocked, now

KEY = "ZZTEST-purpose-only-capability-000000000"
spec = importlib.util.spec_from_file_location("renew", Path(__file__).with_name("renew-dashboard-cat-sources.py"))
renew = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renew)


def binding():
    return {"client": "jag", "sourceId": "jag-case", "generation": "80000000-0000-4000-8000-000000000001",
            "manifestSha256": "b" * 64, "sourceBindingSha256": "c" * 64,
            "identity": {"driveId": "ZZTEST", "itemId": "ZZTEST", "ancestry": ["ZZTEST_ROOT"]}}


def inventory():
    return {"activationId": "ZZTEST_ACTIVATION", "allowlistSha256": "a" * 64, "sources": [binding()]}


def sign(value):
    value["signature"] = hmac.new(KEY.encode(), b"employee-cat-source-reconciliation/v1\n" +
                                 renew.compact({k: v for k, v in value.items() if k != "signature"}), hashlib.sha256).hexdigest()
    return value


def proof(inv, disk, phase="pending"):
    b = inv["sources"][0]
    return sign({"schema": "employee-cat-source-reconciliation/v1", "inventorySha256": disk["inventorySha256"],
                 "activationId": inv["activationId"], "allowlistSha256": inv["allowlistSha256"],
                 **{k: b[k] for k in ("client", "sourceId", "generation", "manifestSha256", "sourceBindingSha256")},
                 "runId": disk["runId"], "checkedAt": now(), "holdPresent": False, "renewalStarted": phase is not None,
                 "check": None if phase is None else {"runId": disk["runId"], "phase": phase, "startedAt": now(),
                                                     "completedAt": None, "receipt": None, "observationSha256": None},
                 "availabilityBlocked": phase is not None, "canBegin": phase is None,
                 "current": None, "target": None, "published": False, "signature": ""})


class RunnerTest(unittest.IsolatedAsyncioTestCase):
    def setup_files(self, root):
        inv = inventory()
        path = root / "inventory.json"
        path.write_text(json.dumps(inv))
        state = root / "state"
        state.mkdir(mode=0o700)
        return inv, path, state

    def env(self, state):
        return {"EMPLOYEE_CAT_REVALIDATION_CAPABILITY": KEY, "EMPLOYEE_CAT_REVALIDATION_STATE_DIR": str(state)}

    async def test_default_is_plan_only_zero_graph_or_posts(self):
        with tempfile.TemporaryDirectory() as tmp:
            _, path, _ = self.setup_files(Path(tmp))
            async def no_get(_):
                self.fail("default cannot observe without app pending")
            def no_post(*_):
                self.fail("default must not POST")
            with patch.object(renew, "INVENTORY", path), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(await renew.run(False, no_get, no_post), 0)

    async def test_begin_intent_and_confirmation_fsynced_before_first_graph(self):
        with tempfile.TemporaryDirectory() as tmp:
            inv, path, state = self.setup_files(Path(tmp))
            def disk():
                return json.loads(next(state.glob("*.json")).read_text())
            order = []
            def post(request, _):
                d = disk()
                if request.get("action") == "beginCheck":
                    self.assertEqual(d["stages"][-1]["phase"], "begin_started")
                    self.assertGreaterEqual(sync.call_count, 4)
                    order.append("begin")
                    return proof(inv, d)
                self.assertEqual(d["stages"][-1]["phase"], "completion_started")
                self.assertGreaterEqual(sync.call_count, 10)
                order.append("complete")
                return {"client": "jag", "outcome": "unchanged", "held": False, "checkedAt": request["observedAt"], "replayed": False}
            async def get(_):
                d = disk()
                self.assertEqual(d["stages"][-1]["phase"], "observing")
                self.assertEqual(d["stages"][-1]["beginProof"]["check"]["phase"], "pending")
                self.assertGreaterEqual(sync.call_count, 8)
                order.append("graph")
                return "transient", None
            with patch.object(renew, "INVENTORY", path), patch.dict(os.environ, self.env(state)), patch.object(state_module.os, "fsync", wraps=os.fsync) as sync, contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(await renew.run(True, get, post), 0)
            self.assertEqual(order, ["begin", "graph", "graph", "complete"])
            self.assertEqual(disk()["status"], "complete")
            raw = next(state.glob("*.json")).read_text()
            self.assertNotIn(KEY, raw)
            self.assertNotIn('"observations"', raw)

    async def test_initial_begin_failure_or_forged_confirmation_observes_nothing(self):
        for failure in ("timeout", "forged"):
            with tempfile.TemporaryDirectory() as tmp:
                inv, path, state = self.setup_files(Path(tmp))
                async def no_get(_):
                    self.fail("failed/ambiguous begin must observe NOTHING")
                def post(*_):
                    if failure == "timeout":
                        raise TimeoutError()
                    d = json.loads(next(state.glob("*.json")).read_text())
                    p = proof(inv, d)
                    p["check"]["runId"] = "foreign"  # do not resign
                    return p
                with patch.object(renew, "INVENTORY", path), patch.dict(os.environ, self.env(state)), contextlib.redirect_stdout(io.StringIO()):
                    self.assertEqual(await renew.run(True, no_get, post), 2)
                    with self.assertRaises(StateBlocked):
                        await renew.run(True, no_get, post)
                d = json.loads(next(state.glob("*.json")).read_text())
                self.assertEqual(d["status"], "unresolved")
                self.assertIsNone(d["stages"][0]["observationStartedAt"])

    async def test_ambiguous_begin_reconciliation_cannot_clear_remote_pending(self):
        with tempfile.TemporaryDirectory() as tmp:
            inv, path, state = self.setup_files(Path(tmp))
            async def no_get(_):
                self.fail("begin failed, observe nothing")
            with patch.object(renew, "INVENTORY", path), patch.dict(os.environ, self.env(state)), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(await renew.run(True, no_get, lambda *_: (_ for _ in ()).throw(TimeoutError())), 2)
                d = json.loads(next(state.glob("*.json")).read_text())
                result = renew.reconcile(d["runId"], "ZZTEST release owner", True, status_get=lambda *_: proof(inv, d))
                self.assertFalse(result[0]["status"]["canBegin"])
                self.assertEqual(json.loads(next(state.glob("*.json")).read_text())["status"], "blocked")
                with self.assertRaises(StateBlocked):
                    await renew.run(True, no_get, lambda *_: self.fail("must not POST"))

    async def test_failed_begin_with_no_remote_state_requires_explicit_inspection(self):
        with tempfile.TemporaryDirectory() as tmp:
            inv, path, state = self.setup_files(Path(tmp))
            async def no_get(_):
                self.fail("failed begin cannot observe")
            with patch.object(renew, "INVENTORY", path), patch.dict(os.environ, self.env(state)), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(await renew.run(True, no_get, lambda *_: (_ for _ in ()).throw(TimeoutError())), 2)
                d = json.loads(next(state.glob("*.json")).read_text())
                inspected = renew.reconcile(d["runId"], "ZZTEST owner", True, status_get=lambda *_: proof(inv, d, phase=None))
                self.assertTrue(inspected[0]["status"]["canBegin"])
                self.assertEqual(json.loads(next(state.glob("*.json")).read_text())["status"], "reconciled")

    async def test_actual_process_death_during_begin_and_completion_keeps_journal(self):
        for phase in ("begin", "completion"):
            with tempfile.TemporaryDirectory() as tmp:
                inv, path, state = self.setup_files(Path(tmp))
                code = f"""import sys,os,asyncio,importlib.util,json
sys.path.insert(0,{str(Path(__file__).parent)!r})
s=importlib.util.spec_from_file_location("fixture",{str(Path(__file__))!r});t=importlib.util.module_from_spec(s);s.loader.exec_module(t)
r=t.renew;r.INVENTORY=__import__('pathlib').Path({str(path)!r})
root=__import__('pathlib').Path({str(state)!r})
async def get(_):
 with (root/'graph-count').open('a') as f:f.write('GET\\\\n')
 return "transient",None
def post(request,key):
 if request.get('action')=='beginCheck':
  if {phase!r}=='begin':os._exit(71)
  return t.proof(json.loads(r.INVENTORY.read_text()),json.loads(next(root.glob('*.json')).read_text()))
 os._exit(71)
asyncio.run(r.run(True,get,post))
"""
                result = subprocess.run([sys.executable, "-c", code], env={**os.environ, **self.env(state)}, capture_output=True, timeout=10)
                self.assertEqual(result.returncode, 71, result.stderr)
                d = json.loads(next(state.glob("*.json")).read_text())
                self.assertEqual(d["status"], "open")
                self.assertEqual(d["stages"][0]["phase"], "begin_started" if phase == "begin" else "completion_started")
                self.assertEqual((state / "graph-count").exists(), phase == "completion")
                j = Journal(str(state), inv)
                try:
                    with self.assertRaises(StateBlocked):
                        j.begin("70000000-0000-4000-8000-000000000001")
                finally:
                    j.close()

    async def test_oldest_stamp_and_130_second_chain_cannot_retimestamp(self):
        start = datetime(2026, 1, 1, tzinfo=timezone.utc)
        clock = [start]
        async def slow(_):
            clock[0] += timedelta(seconds=65)
            return "transient", None
        with self.assertRaises(renew.ObserverStopped):
            await renew.observe(binding(), slow, "ZZTEST", clock=lambda: clock[0])
        clock[0] = start
        async def fast(_):
            clock[0] += timedelta(seconds=1)
            return "transient", None
        self.assertEqual((await renew.observe(binding(), fast, "ZZTEST", clock=lambda: clock[0]))["observedAt"], "2026-01-01T00:00:00.000Z")

    def test_approved_path_is_resolved_once_and_alias_is_not_silently_accepted(self):
        with tempfile.TemporaryDirectory() as tmp:
            inv, _, state = self.setup_files(Path(tmp))
            alias = Path(tmp) / "work-alias"
            alias.symlink_to(state, target_is_directory=True)
            with self.assertRaises(StateBlocked):
                Journal(str(alias), inv)
            j = Journal(str(alias.resolve()), inv)
            try:
                with self.assertRaises(StateBlocked):
                    Journal(str(state), inv)
            finally:
                j.close()

    def test_actual_typescript_begin_confirmation_and_completion_wire(self):
        location = os.environ.get("CAT_REVALIDATION_STATUS_PROOF")
        if not location:
            self.skipTest("Use fixture-only composed CJS proof.")
        entries = json.loads(Path(location).read_text())
        begins = {(e["request"]["client"], e["request"]["runId"]): e for e in entries if e["begin"]}
        for e in entries:
            inv, req, status = e["inventory"], e["request"], e["status"]
            with tempfile.TemporaryDirectory() as tmp:
                j = Journal(tmp, inv)
                try:
                    j.begin(req["runId"])
                    j.begin_intent({"action": "beginCheck", "client": req["client"], "runId": req["runId"]},
                                   next(b["sourceId"] for b in inv["sources"] if b["client"] == req["client"]))
                    begin = e if e["begin"] else begins[(req["client"], req["runId"])]
                    with patch.object(state_module, "now", return_value=begin["status"]["checkedAt"]):
                        j.confirmed(begin["status"], KEY)
                        j.observing()
                    if e["begin"]:
                        self.assertEqual(j.value["stages"][0]["phase"], "observing")
                    else:
                        j.started(req, j.value["stages"][0]["sourceId"])
                        j.unresolved()
                        with patch.object(state_module, "now", return_value=status["checkedAt"]):
                            j.reconcile_status(req["runId"], [status], KEY, "ZZTEST owner", True)
                        disk = json.loads((Path(tmp) / (req["runId"] + ".json")).read_text())
                        self.assertEqual(disk["status"], "reconciled" if status["canBegin"] else "blocked")
                finally:
                    j.close()

    async def test_actual_sdk_error_classes_with_fake_connect(self):
        try:
            import sdk.v2 as sdk
        except ImportError:
            self.skipTest("Run this method separately in existing SDK environment; no provider call.")
        for cls, code, expected in [(sdk.VendorError,403,"denied"),(sdk.VendorError,404,"missing"),
                                    (sdk.VendorError,429,"rate_limit_stop"),(sdk.AuthError,401,"connection_auth_stop_fix_on_integrations_page")]:
            async def get(*_, _cls=cls, _code=code, **__):
                raise _cls("ZZTEST never logged", status=_code)
            with patch.object(sdk, "connect", return_value=SimpleNamespace(api=SimpleNamespace(get=get))):
                if code in (401,429):
                    with self.assertRaises(renew.ObserverStopped) as stopped:
                        await renew.graph_get("https://graph.microsoft.com/v1.0/drives/ZZTEST/items/ZZTEST")
                    self.assertEqual(stopped.exception.status, expected)
                else:
                    self.assertEqual((await renew.graph_get("https://graph.microsoft.com/v1.0/drives/ZZTEST/items/ZZTEST"))[0], expected)

    def test_redirect_refused(self):
        import urllib.error
        with self.assertRaises(urllib.error.HTTPError) as caught:
            renew.NoRedirect().redirect_request(SimpleNamespace(full_url=renew.ENDPOINT),None,302,"",{},"https://fictional.test")
        caught.exception.close()


if __name__ == "__main__":
    unittest.main()
