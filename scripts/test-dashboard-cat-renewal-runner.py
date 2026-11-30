"""Fictional GET adapter only. No SDK import, network or secret access."""
import asyncio
import contextlib
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("renew", Path(__file__).with_name("renew-dashboard-cat-sources.py"))
renew = importlib.util.module_from_spec(spec)
spec.loader.exec_module(renew)


class RunnerTest(unittest.IsolatedAsyncioTestCase):
    async def test_exact_gets_no_bodies_or_post_default(self):
        binding = {"client": "jag", "identity": {"driveId": "ZZTEST_DRIVE", "itemId": "ZZTEST_ITEM",
                                               "ancestry": ["ZZTEST_PARENT", "ZZTEST_ROOT"]}}
        calls = []
        async def get(url):
            calls.append(url)
            return "ok", {"id": url.rsplit("/", 1)[-1], "file": {}, "parentReference": {"id": "ZZTEST_PARENT", "driveId": "ZZTEST_DRIVE"}}
        result = await renew.observe(binding, get, "ZZTEST_RUN")
        self.assertEqual(len(calls), 3)
        self.assertTrue(all(url.startswith("https://graph.microsoft.com/v1.0/drives/ZZTEST_DRIVE/items/") for url in calls))
        self.assertFalse(any("/content" in url or "children" in url or "$search" in url for url in calls))
        self.assertEqual([o["itemId"] for o in result["observations"]], ["ZZTEST_ITEM", "ZZTEST_PARENT", "ZZTEST_ROOT"])
        self.assertEqual(result["observedAt"][-1], "Z")
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "inventory.json"
            p.write_text(json.dumps({"sources": [binding]}))
            def no_post(*_):
                self.fail("observe-only must never POST")
            with patch.object(renew, "INVENTORY", p), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(await renew.run(False, get, no_post), 0)

    async def test_submit_precondition_before_get(self):
        async def no_get(*_):
            self.fail("missing capability must fail before GET")
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(ValueError):
                await renew.run(True, no_get)

    async def test_ambiguous_write_stops_without_retry(self):
        calls = []
        binding = {"client": "jag", "identity": {"driveId": "ZZTEST", "itemId": "ZZTEST", "ancestry": ["ZZTEST_ROOT"]}}
        async def get(_):
            return "denied", None
        def post(*_):
            calls.append("post")
            raise TimeoutError()
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "inventory.json"
            p.write_text(json.dumps({"sources": [binding, binding]}))
            with patch.object(renew, "INVENTORY", p), patch.dict(os.environ, {"EMPLOYEE_CAT_REVALIDATION_CAPABILITY": "ZZTEST" * 8}), contextlib.redirect_stdout(io.StringIO()) as out:
                self.assertEqual(await renew.run(True, get, post), 2)
            self.assertEqual(calls, ["post"])
            self.assertIn("unconfirmed_write_stop", out.getvalue())
            self.assertNotIn("Bearer", out.getvalue())

    async def test_auth_stop_no_further_get_or_post(self):
        calls = []
        async def get(_):
            calls.append("get")
            raise renew.ObserverStopped("connection_auth_stop_fix_on_integrations_page")
        binding = {"client": "jag", "identity": {"driveId": "ZZTEST", "itemId": "ZZTEST", "ancestry": ["ZZTEST_ROOT"]}}
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "inventory.json"
            p.write_text(json.dumps({"sources": [binding, binding]}))
            with patch.object(renew, "INVENTORY", p), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(await renew.run(False, get), 2)
            self.assertEqual(calls, ["get"])

    def test_normalized_metadata_has_no_document_body_or_name(self):
        raw = {"id": "ZZTEST", "name": "ZZTEST not returned", "text": "ZZTEST private text",
               "file": {"hashes": {"quickXorHash": "ZZTEST_HASH"}}, "deleted": {}}
        value = renew.normalized(raw)
        self.assertTrue(value["deleted"])
        self.assertNotIn("text", value)
        self.assertNotIn("name", value)
        self.assertEqual(value["quickXorHash"], "ZZTEST_HASH")

    def test_redirect_cannot_forward_capability(self):
        import urllib.error
        with self.assertRaises(urllib.error.HTTPError) as caught:
            renew.NoRedirect().redirect_request(type("Request", (), {"full_url": renew.ENDPOINT})(), None, 302, "", {}, "https://fictional.test")
        caught.exception.close()


if __name__ == "__main__":
    unittest.main()
