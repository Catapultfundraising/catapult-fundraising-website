# Offline CAT refresh review packaging

This source-only coordinator does not fetch sources, inspect folders, run a routine, distill new advice or publish anything. It packages explicitly supplied **fictional versioned text snapshots and existing cached candidate records** for review. Every package is `PUBLICATION_HELD`, including a completely passing package.

It reuses the existing boundary: cleaned question/passage projection is separate from private exact evidence. The existing `campaign_publication_gate.py` and its supplied website policy CLI remain the publication owners. The generated approval request is deliberately unapproved and cannot pass the existing bridge's `preflight`. Do not turn its flags on and treat it as a valid publication approval.

## Explicit inputs

All five command arguments are mandatory. No environment credentials, default folders, globbing, recursive discovery, imports of acquisition scripts, URLs or subprocess publication calls exist in the coordinator.

```text
python3 scripts/campaign_kb_review_bundle.py \
  --snapshot /explicit/current.json \
  --previous /explicit/previous.json \
  --candidates /explicit/cached-candidates.json \
  --blocklist /explicit/known-identities.txt \
  --out /explicit/new-review-folder
```

The output parent folder must already exist; the output folder itself must not exist. A second run never overwrites an earlier package. Files are private-mode local outputs. The manifest is written last, so a partial folder is not a completed package.

### Current and previous snapshots

Both use:

```json
{
  "schema": 1,
  "runId": "fictional-week-2",
  "asOf": "2026-12-11T12:00:00Z",
  "inventoryComplete": true,
  "sources": [{
    "id": "meeting-one",
    "kind": "granola",
    "revision": "v1",
    "basis": "full_transcript",
    "complete": true,
    "withdrawn": false,
    "sourceSha256": "<sha256 of exact decoded source snapshot bytes>",
    "bytesBase64": "<canonical base64 of UTF-8 snapshot bytes>"
  }]
}
```

The source hash verifies actual snapshot bytes, not a remote original's unobserved freshness. BOM bytes are preserved. Evidence coordinates are Unicode code points in that exact UTF-8 decoding, not byte offsets.

Supported kinds/bases: Granola requires `full_transcript`; SharePoint requires `document_text`; public website requires `public_text`. `summary` is recognized only so it can be held, never accepted as primary Granola evidence. Incomplete sources or inventories withhold candidates. A prior withdrawn source stays held even if a later snapshot clears the flag. The coordinator offers no renewal override.

Revision and content-hash changes invalidate old candidate bindings even when file sizes match. Complete snapshots distinguish removals; incomplete snapshots call absent IDs `unobserved`, not removed. This package does not itself withdraw a live passage.

The `complete`, `inventoryComplete`, authorship and review labels are supplied offline assertions. This tool cannot authenticate them or establish actual remote acquisition completeness. They still need independent review before any publication.

### Cached candidates

```json
{
  "schema": 1,
  "candidates": [{
    "id": "AD-001",
    "section": "Preparation",
    "question": "How should we prepare for an ask?",
    "text": "Review the donor's interests before planning an ask.",
    "sourceId": "meeting-one",
    "sourceRevision": "v1",
    "sourceSha256": "<current snapshot byte hash>",
    "supportStart": 37,
    "supportEnd": 88,
    "supportSha256": "<sha256 of the exact support substring encoded as UTF-8>"
  }],
  "decisions": [{
    "candidateSha256": "<sha256 of canonical entire candidate record>",
    "authorship": "catapult",
    "reusable": true,
    "redactionsResolved": true,
    "revoked": false
  }]
}
```

Use `digest(canonical(candidate))` from the module to bind an existing eligibility decision to the entire candidate, including its source/support binding. Editing the candidate invalidates an old decision. These decisions are eligibility metadata, not publication approvals or proof that the answer is substantively correct. Do not invent decisions for real cached work.

Canonical encoding is sorted-key, compact, non-ASCII-preserving UTF-8 JSON with non-finite numbers forbidden. Duplicate JSON keys, scalar coercions, duplicate source/candidate/review identities, invalid dates, wrong byte hashes, unsupported evidence bases and missing exact support refuse or hold.

Only current, non-withdrawn, complete evidence with matching revision/hash, exact support and a hash-bound eligible reusable Catapult-authored decision reaches the cleaned review projection. Known identities, dollar figures, emails, URLs, active markup and em dashes are held. Unknown identities, semantic entailment and sensitive policies are not solved by pattern matching.

## Output

- `review/passages.json`: only `id`, `section`, `question`, `text`. No private source metadata.
- `private/provenance.json`: private exact support, source revision/hash, candidate hash, source-change accounting and allowlisted hold reasons. Content/publication approval stays false.
- `approval-request.json`: exact input/projection bindings and review requirements, always `approved:false`, `redactionsResolved:false`, `currentRemoteObservationVerified:false`, `state:"PUBLICATION_HELD"`.
- `manifest.json`: exact artifact sizes and hashes, written last.

The supplied blocklist is required and nonempty. Do not substitute a shorter list for real review or assume a passing text scan removes unknown identities. The demo uses only a fictional identity.

## Tests

Supply an unchanged explicit copy of the existing bridge for the refusal test:

```text
CAT_PUBLICATION_GATE_REFERENCE=/explicit/campaign_publication_gate.py \
  python3 -m unittest discover -s scripts -p test_campaign_kb_review_bundle.py -v
python3 -m py_compile scripts/campaign_kb_review_bundle.py scripts/test_campaign_kb_review_bundle.py
```

The tests use fictional data and no provider/network/database calls. One test calls the actual bridge's `preflight` with the generated held request and proves refusal before any CLI execution. No test publishes.

## Still required before a weekly refresh could run end to end

Separately authorized current inventory acquisition, complete full transcripts across approved accounts, exact original/version reconciliation, current cache adapters, per-answer source/meaning/privacy review, runtime withdrawal/renewal handling, the existing exact-release publication approval and an independently reviewed routine installation/run. None is supplied or activated by this offline coordinator.
