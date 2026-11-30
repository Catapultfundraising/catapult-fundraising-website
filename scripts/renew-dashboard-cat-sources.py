#!/usr/bin/env python3
"""GET-only SharePoint observer; receipts disabled unless --submit is explicit.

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


async def observe(binding, get, run_id):
    observations = []
    identity = binding["identity"]
    for item_id in [identity["itemId"], *identity["ancestry"]]:
        # Identity comes only from the released inventory, never URLs in a source.
        url = "https://graph.microsoft.com/v1.0/drives/{}/items/{}".format(
            urllib.parse.quote(identity["driveId"], safe=""), urllib.parse.quote(item_id, safe=""))
        status, raw = await get(url)
        observations.append({"itemId": item_id, "status": status,
                             "metadata": normalized(raw) if status == "ok" else None})
    return {"client": binding["client"], "runId": run_id,
            "observedAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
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
    if not isinstance(result, dict) or result.get("client") != request["client"] or result.get("outcome") not in ("unchanged", "review_hold", "transient"):
        raise ValueError("response shape")
    return {key: result.get(key) for key in ("client", "outcome", "reasons", "held", "checkedAt", "replayed")}


async def run(write=False, get=graph_get, post=submit):
    inventory = json.loads(INVENTORY.read_bytes())
    capability = os.environ.get("EMPLOYEE_CAT_REVALIDATION_CAPABILITY")
    if write and (not capability or not 32 <= len(capability) <= 256):
        raise ValueError("Purpose-bound release capability is not configured; no observation or POST attempted.")
    run_id = str(uuid.uuid4())
    print(json.dumps({"mode": "submit" if write else "observe-only", "runId": run_id,
                      "inventorySha256": hashlib.sha256(compact(inventory)).hexdigest()}))
    failed = False
    for binding in inventory["sources"]:
        try:
            request = await observe(binding, get, run_id)
        except ObserverStopped as exc:
            print(json.dumps({"client": binding["client"], "status": exc.status, "automaticRetry": False}))
            return 2
        if not write:
            print(json.dumps({"client": binding["client"], "observations": len(request["observations"]),
                              "receiptWritten": False}))
            continue
        try:
            result = await asyncio.to_thread(post, request, capability)
            print(json.dumps(result))
            failed |= result["outcome"] != "unchanged"
        except (urllib.error.URLError, ValueError, TimeoutError):
            # Ambiguous delivery is NEVER retried. Preserve runId for read-only
            # head/receipt reconciliation by the release owner.
            print(json.dumps({"client": binding["client"], "status": "unconfirmed_write_stop",
                              "runId": run_id, "automaticRetry": False}))
            return 2
    return 1 if failed else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--submit", action="store_true", help="Requires separately approved purpose-bound release capability")
    args = parser.parse_args()
    try:
        raise SystemExit(asyncio.run(asyncio.wait_for(run(args.submit), timeout=240)))
    except (ValueError, TimeoutError):
        print(json.dumps({"status": "preflight_or_deadline_stop", "automaticRetry": False}))
        raise SystemExit(2)
