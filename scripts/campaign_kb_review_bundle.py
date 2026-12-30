"""Offline CAT review packaging only. No discovery, acquisition or publication.

Consumes explicit versioned UTF-8 snapshots and cached candidates. Every output
is PUBLICATION_HELD and requires the existing publication-policy owner later.
Only Python's standard library is used. See the accompanying operator notes.
"""
import argparse
import base64
import binascii
import datetime as dt
import hashlib
import json
import re
from pathlib import Path


class InputError(ValueError):
    """Safe allowlisted failure code, never source content or a filesystem path."""


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode("utf-8")


def exact(value, fields, code):
    if not isinstance(value, dict) or set(value) != set(fields):
        raise InputError(code)


def text(value, maximum=240):
    return isinstance(value, str) and 0 < len(value) <= maximum and value == value.strip() and not re.search(r"[\x00-\x1f\x7f]", value)


def ident(value):
    return text(value, 160) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,159}", value) is not None


def sha(value):
    return isinstance(value, str) and re.fullmatch(r"[a-f0-9]{64}", value) is not None


def timestamp(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", value):
        raise InputError("invalid_snapshot_time")
    try:
        return dt.datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)
    except ValueError as error:
        raise InputError("invalid_snapshot_time") from error


def no_duplicates(pairs):
    value = {}
    for key, item in pairs:
        if key in value:
            raise InputError("duplicate_json_key")
        value[key] = item
    return value


def load_json(path, limit):
    # Explicit file only. No directory traversal, globbing, network or fallbacks.
    if not path.is_file() or path.is_symlink() or path.stat().st_size > limit:
        raise InputError("invalid_input_file")
    raw = path.read_bytes()
    if len(raw) > limit:
        raise InputError("input_too_large")
    try:
        value = json.loads(raw.decode("utf-8"), object_pairs_hook=no_duplicates,
                           parse_constant=lambda _: (_ for _ in ()).throw(InputError("nonfinite_json")))
    except (UnicodeError, json.JSONDecodeError) as error:
        raise InputError("invalid_json") from error
    return value, digest(raw)


def snapshot(value):
    exact(value, ["schema", "runId", "asOf", "inventoryComplete", "sources"], "invalid_snapshot")
    if type(value["schema"]) is not int or value["schema"] != 1 or not ident(value["runId"]) or type(value["inventoryComplete"]) is not bool:
        raise InputError("invalid_snapshot")
    timestamp(value["asOf"])
    if not isinstance(value["sources"], list) or len(value["sources"]) > 200:
        raise InputError("invalid_source_inventory")
    sources = {}
    for source in value["sources"]:
        exact(source, ["id", "kind", "revision", "basis", "complete", "withdrawn", "sourceSha256", "bytesBase64"], "invalid_source")
        if not ident(source["id"]) or source["id"] in sources or not text(source["revision"]) or source["kind"] not in ("granola", "sharepoint", "website") or source["basis"] not in ("full_transcript", "document_text", "public_text", "summary"):
            raise InputError("invalid_source")
        if type(source["complete"]) is not bool or type(source["withdrawn"]) is not bool or not sha(source["sourceSha256"]) or not isinstance(source["bytesBase64"], str) or len(source["bytesBase64"]) > 350_000:
            raise InputError("invalid_source")
        try:
            raw = base64.b64decode(source["bytesBase64"], validate=True)
            decoded = raw.decode("utf-8")  # BOM remains part of the version and coordinates.
        except (UnicodeError, binascii.Error, ValueError) as error:
            raise InputError("invalid_source_bytes") from error
        if not raw or len(raw) > 262_144 or base64.b64encode(raw).decode("ascii") != source["bytesBase64"] or digest(raw) != source["sourceSha256"]:
            raise InputError("source_hash_mismatch")
        sources[source["id"]] = {**source, "text": decoded}
    return sources


CANDIDATE_FIELDS = ["id", "section", "question", "text", "sourceId", "sourceRevision", "sourceSha256", "supportStart", "supportEnd", "supportSha256"]


def candidates(value):
    exact(value, ["schema", "candidates", "decisions"], "invalid_cache")
    if type(value["schema"]) is not int or value["schema"] != 1 or not isinstance(value["candidates"], list) or len(value["candidates"]) > 500 or not isinstance(value["decisions"], list) or len(value["decisions"]) > 500:
        raise InputError("invalid_cache")
    seen = set()
    for row in value["candidates"]:
        exact(row, CANDIDATE_FIELDS, "invalid_candidate")
        if not ident(row["id"]) or row["id"] in seen or not ident(row["sourceId"]) or not text(row["sourceRevision"]) or not sha(row["sourceSha256"]) or not sha(row["supportSha256"]):
            raise InputError("invalid_candidate")
        if not all(text(row[key], maximum) for key, maximum in (("section", 160), ("question", 1000), ("text", 4000))) or type(row["supportStart"]) is not int or type(row["supportEnd"]) is not int or not 0 <= row["supportStart"] < row["supportEnd"] <= 262_144:
            raise InputError("invalid_candidate")
        seen.add(row["id"])
    decisions = {}
    for row in value["decisions"]:
        exact(row, ["candidateSha256", "authorship", "reusable", "redactionsResolved", "revoked"], "invalid_decision")
        if not sha(row["candidateSha256"]) or row["candidateSha256"] in decisions or row["authorship"] not in ("catapult", "third_party", "unknown") or any(type(row[k]) is not bool for k in ("reusable", "redactionsResolved", "revoked")):
            raise InputError("invalid_decision")
        decisions[row["candidateSha256"]] = row
    return decisions


def source_changes(current, previous, complete):
    changed = {}
    for key in sorted(set(current) | set(previous)):
        a, b = previous.get(key), current.get(key)
        if b is None:
            status = "removed" if complete else "unobserved"
        elif a is None:
            status = "added"
        elif b["withdrawn"] and not a["withdrawn"]:
            status = "withdrawn"
        elif (a["revision"], a["sourceSha256"], a["basis"], a["complete"], a["withdrawn"]) != (b["revision"], b["sourceSha256"], b["basis"], b["complete"], b["withdrawn"]):
            status = "changed"
        else:
            status = "unchanged"
        changed[key] = {"state": status, "previousSha256": a["sourceSha256"] if a else None, "currentSha256": b["sourceSha256"] if b else None}
    return changed


def build(current, previous, cache, blocked_names, input_hashes):
    sources, old = snapshot(current), snapshot(previous)
    if timestamp(previous["asOf"]) > timestamp(current["asOf"]):
        raise InputError("snapshot_order")
    decisions = candidates(cache)
    clean_rows, evidence, holds = [], [], []
    for row in cache["candidates"]:
        version = digest(canonical(row))
        decision, source = decisions.get(version), sources.get(row["sourceId"])
        reasons = []
        if not current["inventoryComplete"]:
            reasons.append("inventory_incomplete")
        if source is None:
            reasons.append("source_not_in_current_snapshot")
        else:
            if source["withdrawn"]:
                reasons.append("source_withdrawn")
            if old.get(source["id"], {}).get("withdrawn"):
                reasons.append("source_previously_withdrawn")
            if not source["complete"]:
                reasons.append("source_incomplete")
            expected_basis = {"granola": "full_transcript", "sharepoint": "document_text", "website": "public_text"}[source["kind"]]
            if source["basis"] != expected_basis:
                reasons.append("unsupported_evidence_basis")
            if (source["revision"], source["sourceSha256"]) != (row["sourceRevision"], row["sourceSha256"]):
                reasons.append("stale_source_binding")
            quote = source["text"][row["supportStart"]:row["supportEnd"]]
            if row["supportEnd"] > len(source["text"]) or digest(quote.encode("utf-8")) != row["supportSha256"]:
                reasons.append("support_mismatch")
        if decision is None:
            reasons.append("missing_hash_bound_eligibility_review")
        else:
            if decision["revoked"]:
                reasons.append("candidate_revoked")
            if decision["authorship"] != "catapult":
                reasons.append("authorship_not_catapult")
            if not decision["reusable"]:
                reasons.append("client_only_or_unresolved_scope")
            if not decision["redactionsResolved"]:
                reasons.append("redactions_unresolved")
        projection = {key: row[key] for key in ("id", "section", "question", "text")}
        public_text = " ".join(row[k] for k in ("section", "question", "text"))
        if re.search(r"\$\s*\d|https?://|www\.|[\w.+-]+@[\w.-]+\.\w+|\u2014|[<>]", public_text, re.I):
            reasons.append("unsafe_review_projection")
        if any(re.search(r"(?<!\w)" + re.escape(name) + r"(?!\w)", public_text, re.I) for name in blocked_names):
            reasons.append("known_identity_in_projection")
        if reasons:
            holds.append({"candidateId": row["id"], "candidateSha256": version, "reasons": sorted(set(reasons))})
            continue
        clean_rows.append(projection)
        evidence.append({
            "candidateId": row["id"], "candidateSha256": version,
            "sourceId": source["id"], "sourceRevision": source["revision"], "sourceSha256": source["sourceSha256"],
            "sourceBasis": source["basis"], "supportStart": row["supportStart"], "supportEnd": row["supportEnd"],
            "coordinateBasis": "Unicode code points in exact decoded UTF-8 snapshot, BOM preserved",
            "supportSha256": row["supportSha256"], "exactSupport": quote,
            "contentApproved": False, "publicationApproved": False,
        })
    projection_bytes = canonical(clean_rows)
    approval = {
        "schema": 1, "state": "PUBLICATION_HELD", "approved": False, "redactionsResolved": False, "revoked": False,
        "runId": current["runId"], "snapshotAsOf": current["asOf"], "currentRemoteObservationVerified": False,
        "projectionSha256": digest(projection_bytes), "inputHashes": input_hashes,
        "sourceVersions": sorted({s["sourceSha256"] for s in sources.values()}),
        "counts": {"cached": len(cache["candidates"]), "reviewable": len(clean_rows), "held": len(holds)},
        "requiredReview": [
            "Verify current remote inventory and complete full-transcript acquisition separately.",
            "Review each cleaned question and answer against the private exact supporting span for meaning, authorship and confidentiality.",
            "Resolve held and removed/withdrawn source impacts; do not treat an omitted candidate as approved or withdrawn at runtime.",
            "Obtain a separate current exact-hash, exact-release publication review through the existing publication-policy owner.",
        ],
        "publicationOwner": "campaign_publication_gate.preflight/publish and its supplied website policy CLI",
    }
    private = {
        "schema": 1, "runId": current["runId"], "inputHashes": input_hashes,
        "sourceChanges": source_changes(sources, old, current["inventoryComplete"]),
        "evidence": evidence, "holds": holds,
        "contentApproved": False, "publicationApproved": False,
    }
    return {"review/passages.json": projection_bytes, "private/provenance.json": canonical(private), "approval-request.json": canonical(approval)}


def package(snapshot_path, previous_path, cache_path, blocklist_path, out):
    current, current_hash = load_json(snapshot_path, 75_000_000)
    previous, previous_hash = load_json(previous_path, 75_000_000)
    cache, cache_hash = load_json(cache_path, 4_000_000)
    if not blocklist_path.is_file() or blocklist_path.is_symlink() or blocklist_path.stat().st_size > 100_000:
        raise InputError("invalid_blocklist")
    blocklist_raw = blocklist_path.read_bytes()
    if len(blocklist_raw) > 100_000:
        raise InputError("invalid_blocklist")
    try:
        names = [name.strip() for name in blocklist_raw.decode("utf-8").splitlines() if name.strip()]
    except UnicodeError as error:
        raise InputError("invalid_blocklist") from error
    if not names or len(names) > 2000 or any(not text(name, 160) for name in names):
        raise InputError("invalid_blocklist")
    hashes = {"snapshot": current_hash, "previousSnapshot": previous_hash, "candidateCache": cache_hash, "blocklist": digest(blocklist_raw)}
    files = build(current, previous, cache, names, hashes)
    # No overwriting accepted/reviewed artifacts. A partial write has no manifest.
    out.mkdir(mode=0o700, parents=False, exist_ok=False)
    manifest = {"schema": 1, "state": "PUBLICATION_HELD", "files": {}}
    for name, raw in files.items():
        target = out / name
        target.parent.mkdir(mode=0o700, exist_ok=True)
        with target.open("xb") as handle:
            handle.write(raw)
        target.chmod(0o600)
        manifest["files"][name] = {"sha256": digest(raw), "bytes": len(raw)}
    with (out / "manifest.json").open("xb") as handle:
        handle.write(canonical(manifest))
    (out / "manifest.json").chmod(0o600)
    return json.loads(files["approval-request.json"])["counts"]


def main():
    parser = argparse.ArgumentParser(description="Package cached CAT advice for private review only; always PUBLICATION_HELD.")
    for name in ("snapshot", "previous", "candidates", "blocklist", "out"):
        parser.add_argument("--" + name, type=Path, required=True)
    args = parser.parse_args()
    try:
        counts = package(args.snapshot, args.previous, args.candidates, args.blocklist, args.out)
    except InputError as error:
        parser.exit(2, f"Review packaging stopped: {error}. Fix the explicit input; no publication was attempted.\n")
    except (OSError, ValueError):
        parser.exit(2, "Review packaging stopped: local_file_error. Check explicit input readability and choose a new writable output folder; no publication was attempted.\n")
    print(json.dumps({"state": "PUBLICATION_HELD", **counts}))


if __name__ == "__main__":
    main()
