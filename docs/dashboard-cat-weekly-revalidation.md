# Employee CAT: held weekly SharePoint revalidation release

**Implementation for review; not activated.** This does not reopen initial
admission, import new content, create a schedule or authorize production setup.

## Scope and owners

The reviewed metadata-only inventory is
`lib/dashboard-cat/weekly-source-inventory.json`. It binds the original sealed
activation/allowlist and exactly six SharePoint cases to generation, manifest,
source-object, original-byte and payload SHA-256s; exact identity/ancestry,
version and Graph baseline are preserved. The setup reconciliation hashed all
six local cached originals, all seven admitted payloads and all six manifests.
No source bodies or original files are included in this change.

`source-revalidation.server.ts` owns receipts and their reads. The separate
`employee-cat-source-verifications/v1/{client}/{sourceId}` namespace contains
immutable `receipts/{runId}.json` followed by a conditional `current.json`.
The existing production-held corpus, pointers, manifests, chunks and seal are
never written. Each receipt binds the full inventory entry, activation digest,
actual normalized observations' digest, observation/server-acceptance times,
method, result and prior receipt reference. A domain-separated HMAC using the
purpose-bound capability authenticates every receipt on reads; a storage-only
forgery cannot renew freshness by changing a timestamp and recomputing a head
digest. This is metadata/version continuity,
**not a fresh cryptographic measurement of remote bytes**, content approval,
OCR, exhaustive folder search, or a replacement admission.

`POST /api/employee-cat-source-revalidation` accepts only the four-key normalized
runner request (`client`, `runId`, `observedAt`, `observations`). It determines
the outcome itself from fixed identities and metadata, not `unchanged:true`.
It verifies the live seal, manifest, source and payload before any receipt
write and rechecks the original corpus pointer before head publication.
Caller-selected paths, URLs, versions, content, roots or replacement selectors
are rejected. Requests are ≤32 KB, observations must be no more than 120 seconds
old, not future, and strictly newer than the current observation. The route's
60-second platform limit and the runner's 240-second overall limit bound work.

Changed metadata, moved ancestry, missing/deleted/denied sources, and incomplete
metadata create a **sticky review hold**. Later matching metadata cannot clear
it; resolving it requires a separately reviewed release/policy. Transient
failures retain only the prior genuine success time (or original admission time)
and expire normally. Disabling ingress does not hide existing holds.

`documents-answer.server.ts` selects required sources first, then checks their
individual clocks. Prompt metadata, visible notice and source references agree.
The existing strict **>24-hour warning / >7-day hard stop** remains. During
generation and the final response fence it rechecks corpus and verification
heads and age. Any refresh, failure or hold appearing during generation discards
the response. Existing route authentication remains unchanged and independently
rechecked by its owner.

- JAG's SharePoint case does not renew its historical shared meeting summary.
  A case+meeting request refuses once that meeting expires.
- IMAS keeps the original explicitly partial title and reviewed pages 8, 10, 11,
  20 excerpts; no re-OCR/download occurs.
- No new FAQs, folder discoveries, Granola reads, Launch access or data-query
  behavior is introduced.

## Exact activation blocker

The release owner must approve and provision **one new, independent,
purpose-bound bearer capability** for this receipt endpoint only. It must be
32–256 characters, cryptographically random, distinct from `PORTAL_WRITE_SECRET`,
`CRON_SECRET` and dashboard/staff credentials, stored in an approved secret
store, and delivered to the trusted scheduled runner without chat, logs or
checked-in files. The ingress deliberately accepts none of those broader
credentials, and it does not hold runtime Microsoft Graph credentials.

The deployed application and the trusted runner need
`EMPLOYEE_CAT_REVALIDATION_CAPABILITY` with the same independently approved
value; production ingress additionally requires
`EMPLOYEE_CAT_REVALIDATION_ENABLED=1`. **Neither is created or enabled by this
patch.** With the flag absent/off or the capability missing/invalid, ingress
returns 403 before body or store work. Do not reuse/export the broad production
write secret to bypass this blocker.

Retain the capability for receipt signature verification even when disabling
ingress; removing/rotating it with existing receipts makes those source reads
fail closed, never fall back to an earlier success. Key rotation/migration is
a separately reviewed operation; there is deliberately no unsigned fallback.

This is a trusted-observer capability, not proof obtained directly from Graph
by the endpoint: whoever holds it can attest only the released fixed-source
metadata lane. Release review must approve the runner code, its immutable
inventory/digest and this trust boundary. A generic caller with old service
auth or an employee session cannot attest a source check.

Before activation, independently reconcile the actual deployment, unchanged
production configuration, original seal and six pointer/manifests against the
completed admission journal. Do not invoke the old initial importer, remove
the seal, widen its expired window, clear a pointer or mutate a manifest.

## Runner handoff (no schedule created)

Run `scripts/renew-dashboard-cat-sources.py` from the approved released checkout
in Viktor's SDK environment with the existing `microsoft_graph_api` connection:

```sh
# Read-only observations, no receipt writes:
python scripts/renew-dashboard-cat-sources.py

# Only AFTER release review and capability provisioning:
python scripts/renew-dashboard-cat-sources.py --submit
```

The fixed inventory drives 20 metadata GETs (six leaves plus recorded ancestors)
with explicit `$select`; there are no source-content downloads, recursive
children reads, models, subscriptions, new Graph credentials or Microsoft
writes. The sole POST destination is the fixed HTTPS production receipt
endpoint at `https://www.catapultfr.com/api/employee-cat-source-revalidation`;
redirects are refused. There is no URL override. Confirm that exact canonical
hostname during release preflight: a redirect is a hard stop, never followed
with the capability.

The runner's async work budget is 240 seconds. An already in-flight HTTPS POST
has its own 45-second timeout and may need that bounded drain before the process
exits; schedule runtime limits must leave room for it.

Validate read-only observations first, then an approved controlled first-source
receipt and all-six run, and finally walk normal authenticated CAT controls.
The standard runner submits all six sequentially; the release owner's first
single-source controlled test should call the bounded ingress with the exact
first fixed binding, not add a permanent caller-selected inventory/URL override.
No live control walk or production receipt test has been performed by this patch.

The parent task owns schedule creation/testing. Use **one weekly scheduled task**
with owner/time zone, first run before original expiry and failure notifications.
Original admission time is `2026-11-30T05:26:19.000Z`; original hard stop is
strictly after `2026-12-07T05:26:19.000Z`. Weekly renewal has no failure cushion
and does not remove the six-day warning interval; do not change the policy or
silently introduce a grace period. No scheduling/config change belongs in
`vercel.json` for this release.

Exit 0 means all submitted outcomes unchanged (or observe-only completed, where
**no receipt was written**). Exit 1 means at least one submitted hold/transient
outcome. Exit 2 is preflight/auth/policy/deadline stop or ambiguous receipt write.
Every nonzero exit needs a concise owner notification, not an automatic mutation
retry. Do not log capability values, source bodies or raw provider errors.
On integration auth stop, fix the existing connection on the Integrations page.

## Ambiguity, audit and disabling

For a timeout/409/unconfirmed write, retain the printed run ID. Through an
approved read-only storage route inspect only that source's exact head and
`receipts/{runId}.json`; verify bytes/digest and predecessor. A receipt may be an
unpublished orphan. The endpoint accepts an identical replay only when that
run is already the current head; conflicting duplicates, older observations
and orphan replays refuse. The runner never retries POST, adopts an orphan or
repairs a pointer.

To stop writes, set the new ingress enable flag off through the approved release
process. Existing evidence heads remain authoritative for holds and freshness;
do not delete them to regain access or fall back to an earlier success. Expiry
is natural when successful revalidation stops. A changed file needs a reviewed
replacement owner rooted in the original seal, not this unchanged-version lane.

## Offline checks

```sh
node scripts/test-dashboard-cat-revalidation.cjs
python scripts/test-dashboard-cat-renewal-runner.py
for f in scripts/test-dashboard-cat*.cjs; do node "$f" || exit; done
npx tsc --noEmit
```

The synthetic acceptance fixture exercises actual ingress → receipt/CAS owner →
answer/final-source fence. It contains no private source text or production
credentials. Before/after proof is textual/runtime evidence, not a production
rollout claim.
