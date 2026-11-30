#!/usr/bin/env python3
"""Plan-only by default. --submit confirms app pending BEFORE SharePoint GETs.

Run in Viktor's SDK environment, not Vercel. Never downloads source bodies.
The only permitted POST is the purpose-bound receipt ingress on catapultfr.com.
No initial importer, broad PORTAL_WRITE_SECRET, Graph credential export or retry.
"""
import argparse
import asyncio
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import urllib.error
import urllib.parse
import urllib.request
import uuid
import time
from dashboard_cat_renewal_state import Journal, StateBlocked, timestamp

INVENTORY = Path(__file__).resolve().parents[1] / "lib/dashboard-cat/weekly-source-inventory.json"
ENDPOINT = "https://www.catapultfr.com/api/employee-cat-source-revalidation"
SELECT = "id,eTag,cTag,size,lastModifiedDateTime,parentReference,file,folder,deleted"

class ObserverStopped(Exception):
    def __init__(self, status):
        self.status = status


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()


def normalized(raw):
    parent = raw.get("parentReference")
    if not isinstance(parent, dict):
        parent = {}
    file = raw.get("file")
    hashes = file.get("hashes") if isinstance(file, dict) else None
    return {
        "id": raw.get("id"), "driveId": parent.get("driveId"),
        "parentId": parent.get("id"), "deleted": "deleted" in raw and raw["deleted"] is not None,
        "isFile": isinstance(file, dict), "isFolder": isinstance(raw.get("folder"), dict),
        "eTag": raw.get("eTag"), "cTag": raw.get("cTag"), "size": raw.get("size"),
        "lastModifiedDateTime": raw.get("lastModifiedDateTime"),
        "quickXorHash": hashes.get("quickXorHash") if isinstance(hashes, dict) else None,
    }


async def observe(binding, get, run_id, clock=None):
    clock = clock or (lambda: datetime.now(timezone.utc))
    oldest = clock()  # Bound the leaf observation, not the final ancestor GET.
    started = time.monotonic()
    observations = []
    identity = binding["identity"]
    for item_id in [identity["itemId"], *identity["ancestry"]]:
        # Identity comes only from the released inventory, never URLs in a source.
        url = "https://graph.microsoft.com/v1.0/drives/{}/items/{}".format(
            urllib.parse.quote(identity["driveId"], safe=""), urllib.parse.quote(item_id, safe=""))
        status, raw = await get(url)
        observations.append({"itemId": item_id, "status": status,
                             "metadata": normalized(raw) if status == "ok" else None})
    age = (clock() - oldest).total_seconds()
    if age < 0 or age > 120 or time.monotonic() - started > 120:
        raise ObserverStopped("observation_chain_expired_no_submit")
    return {"client": binding["client"], "runId": run_id,
            "observedAt": oldest.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
            "observations": observations}


async def graph_get(url):
    from sdk.v2 import connect, IntegrationError, VendorError, AuthError
    try:
        result = await connect("microsoft_graph_api").api.get(url, params={"$select": SELECT})
        raw = result.data
        if not isinstance(raw, dict) or "error" in raw:
            return "transient", None
        return "ok", raw
    except AuthError:
        raise ObserverStopped("connection_auth_stop_fix_on_integrations_page") from None
    except VendorError as exc:
        # No exception messages, URLs, tokens or raw provider responses in logs.
        status = getattr(exc, "status", None)
        if status in (401, 403):
            return "denied", None
        if status in (404, 410):
            return "missing", None
        if status == 429:
            raise ObserverStopped("rate_limit_stop") from None
        return "transient", None
    except IntegrationError:
        raise ObserverStopped("connection_or_policy_stop") from None


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # Never forward the capability to a redirect target.
        raise urllib.error.HTTPError(req.full_url, code, "redirect refused", headers, fp)


def submit(request, capability):
    req = urllib.request.Request(ENDPOINT, data=compact(request), method="POST",
                                 headers={"Authorization": "Bearer " + capability, "Content-Type": "application/json"})
    with urllib.request.build_opener(NoRedirect).open(req, timeout=45) as response:
        raw = response.read(4097)
    if len(raw) > 4096:
        raise ValueError("response size")
    result = json.loads(raw)
    if request.get("action") == "beginCheck":
        return result  # Journal authenticates exact signed pending confirmation.
    if not isinstance(result, dict) or result.get("client") != request["client"] or result.get("outcome") not in ("unchanged", "review_hold", "transient"):
        raise ValueError("response shape")
    return {key: result.get(key) for key in ("client", "outcome", "reasons", "held", "checkedAt", "replayed")}

def get_status(client, run_id, capability):
    # Same purpose capability, fixed exact-source read-only GET; usable while
    # POST enable flag is off. No Blob credentials or broad service secret.
    url = ENDPOINT + "?" + urllib.parse.urlencode({"client": client, "runId": run_id})
    req = urllib.request.Request(url, method="GET", headers={"Authorization": "Bearer " + capability})
    with urllib.request.build_opener(NoRedirect).open(req, timeout=45) as response:
        raw = response.read(4097)
    if len(raw) > 4096:
        raise StateBlocked("Bounded status response exceeded its limit.")
    return json.loads(raw)


def reconcile(run_id, operator, observer_stopped, status_get=get_status):
    key = os.environ.get("EMPLOYEE_CAT_REVALIDATION_CAPABILITY")
    if not key or not 32 <= len(key) <= 256 or not operator or observer_stopped is not True:
        raise StateBlocked("Explicit release-owner reconciliation and drained observer confirmation are required.")
    state = Journal(os.environ.get("EMPLOYEE_CAT_REVALIDATION_STATE_DIR"), json.loads(INVENTORY.read_bytes()))
    try:
        _, pending = state.pending(run_id)
        statuses = [status_get(stage["client"], run_id, key) for stage in pending]
        return state.reconcile_status(run_id, statuses, key, operator, observer_stopped)
    finally:
        state.close()


async def run(write=False, get=graph_get, post=submit):
    inventory = json.loads(INVENTORY.read_bytes())
    capability = os.environ.get("EMPLOYEE_CAT_REVALIDATION_CAPABILITY")
    if write and (not capability or not 32 <= len(capability) <= 256):
        raise ValueError("Purpose-bound release capability is not configured; no observation or POST attempted.")
    run_id = str(uuid.uuid4())
    journal = Journal(os.environ.get("EMPLOYEE_CAT_REVALIDATION_STATE_DIR"), inventory) if write else None
    try:
        if journal:
            journal.begin(run_id)
        return await observed_run(inventory, run_id, capability, journal, get, post)
    finally:
        if journal:
            try:
                journal.unresolved()  # Includes cancellation, interruption and pre-POST stops.
            finally:
                journal.close()


async def observed_run(inventory, run_id, capability, journal, get, post):
    write = journal is not None
    print(json.dumps({"mode": "submit" if write else "plan-only", "runId": run_id,
                      "inventorySha256": hashlib.sha256(compact(inventory)).hexdigest()}), flush=True)
    failed = False
    for binding in inventory["sources"]:
        if not write:
            print(json.dumps({"client": binding["client"], "sourceId": binding["sourceId"],
                              "mode": "plan-only", "graphReads": 0, "receiptWritten": False}), flush=True)
            continue
        try:
            begin = {"action": "beginCheck", "client": binding["client"], "runId": run_id}
            journal.begin_intent(begin, binding["sourceId"])  # durable BEFORE begin POST.
            proof = await asyncio.to_thread(post, begin, capability)
            journal.confirmed(proof, capability)  # durable signed app pending BEFORE Graph.
            journal.observing()  # durable observation-started BEFORE first leaf GET.
        except (urllib.error.URLError, ValueError, TimeoutError):
            print(json.dumps({"client": binding["client"], "status": "begin_unconfirmed_observed_nothing",
                              "runId": run_id, "automaticRetry": False}), flush=True)
            return 2
        try:
            request = await observe(binding, get, run_id)
        except ObserverStopped as exc:
            print(json.dumps({"client": binding["client"], "status": exc.status, "automaticRetry": False}), flush=True)
            return 2
        try:
            age = datetime.now(timezone.utc).timestamp() - timestamp(request["observedAt"])
            if age < 0 or age > 120:
                raise ObserverStopped("observation_chain_expired_no_submit")
            journal.started(request, binding["sourceId"])  # durable fsync BEFORE POST.
            result = await asyncio.to_thread(post, request, capability)
            journal.returned(result)  # durable exact returned outcome before progressing.
            print(json.dumps(result), flush=True)
            failed |= result["outcome"] != "unchanged"
        except (urllib.error.URLError, ValueError, TimeoutError):
            # Ambiguous delivery is NEVER retried. Preserve runId for read-only
            # head/receipt reconciliation by the release owner.
            print(json.dumps({"client": binding["client"], "status": "unconfirmed_write_stop",
                              "runId": run_id, "automaticRetry": False}), flush=True)
            return 2
    if journal:
        journal.complete(blocked=failed)
    return 1 if failed else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--submit", action="store_true", help="Requires separately approved purpose-bound release capability")
    parser.add_argument("--reconcile-run", help="Purpose-auth GET reconciliation of one unresolved UUID; never POSTs")
    parser.add_argument("--operator", help="Release owner recording the read-only reconciliation")
    parser.add_argument("--observer-stopped", action="store_true", help="Confirm the old observer process exited/drained and its schedule is paused")
    args = parser.parse_args()
    try:
        if args.reconcile_run:
            if args.submit:
                raise StateBlocked("Reconcile is a separate read-only command.")
            result = reconcile(args.reconcile_run, args.operator, args.observer_stopped)
            print(json.dumps({"status": "reconciled_read_only", "runId": args.reconcile_run,
                              "sources": [{"client": s["client"], "disposition": s["disposition"],
                                           "held": s["status"]["holdPresent"]} for s in result]}), flush=True)
        else:
            if args.operator or args.observer_stopped:
                raise StateBlocked("Reconciliation flags are only accepted by the read-only command.")
            raise SystemExit(asyncio.run(asyncio.wait_for(run(args.submit), timeout=240)))
    except (ValueError, TimeoutError, ObserverStopped, OSError):
        print(json.dumps({"status": "preflight_or_deadline_stop_check_durable_journal", "automaticRetry": False}), flush=True)
        raise SystemExit(2)
