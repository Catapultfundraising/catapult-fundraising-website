# Employee CAT: held weekly unchanged-source renewal

**Private implementation for review; not activated.** No schedule, production
configuration, source/corpus write, merge or production test is authorized by
this document. Original admission remains sealed and its expired write window
must never be replayed/reopened.

## Narrow purpose and trust boundary

`lib/dashboard-cat/weekly-source-inventory.json` binds exactly six reviewed
SharePoint cases to their original activation/allowlist, generations, manifests,
source-object/original-byte/payload SHA-256s, item/drive IDs, ordered ancestry and
original metadata versions. Setup privately reconciled six cached originals,
seven admitted payloads and six manifests. No source bodies are in this patch.

The trusted runner uses the existing Graph SDK connection for 20 exact metadata
GETs: six leaves plus recorded ancestors, no recursive enumeration, file-content
download, OCR, model, new Graph credential, subscription or Microsoft write.
Original SHA-256s remain historical identities: metadata continuity/quickXor is
**not** a fresh cryptographic hash of remote bytes or new content approval.
Changed sources need separate review/replacement, never automatic extraction.

The fixed purpose capability authorizes this reviewed observer to attest those
connector results. The endpoint does not independently call Graph. No staff
session, model/browser request, broad service/cron key, caller-selected storage
path, URL, root, replacement version or source content is accepted.

## Availability boundary comes BEFORE observation

The default command is **plan-only: zero Graph reads and zero POSTs**. `--submit`
uses this exact per-source protocol:

1. Fsync local run UUID/inventory, then per-client **begin intent before POST**.
2. Purpose-auth `POST /api/employee-cat-source-revalidation` with exactly
   `{action:"beginCheck",client,runId}` verifies the sealed source/payload and
   current renewal state. It writes a permanent signed `renewal-started.json`
   marker and conditionally publishes signed `check-state.json` as `pending`.
3. Runner authenticates and fsyncs the app's exact signed pending confirmation,
   then fsyncs observation-started **before the first Graph GET**. If any begin
   write/response/confirmation is failed or ambiguous, it observes **nothing**.
4. Capture `observedAt` before the first leaf GET; collect the exact chain. Wall
   age and monotonic elapsed budget must remain within 120 seconds; recheck
   immediately before completion. Never retimestamp slow/old leaf evidence.
5. Fsync actual observation-request digest/completion-started, then submit the
   existing four-key `{client,runId,observedAt,observations}` body. It must match
   the app's exact pending run and original source binding. The app CASes it to
   `completing`, bound to the actual canonical request digest, once only.
6. Validate all original leaf metadata and own-client ancestor edges. Immutable
   signed receipt first, current receipt-head CAS next. Only a fully validated
   **unchanged** result can CAS that exact completing revision to `completed`,
   bound to the actual published head/run/receipt SHA and observation digest.
7. Reads verify completed check state against the **actual current signed
   receipt and head on every read**. Final answer fences include check-state
   revision, marker, receipt head and original corpus/auth/age fences.

All renewal state is outside the original corpus under
`employee-cat-source-verifications/v1/{client}/{sourceId}`. No source text,
original generation/manifest/payload/pointer, seal, preferred version or
configuration is modified. Every state/receipt/confirmation is HMAC authenticated
using the purpose capability with domain separation.

Pending/completing/blocked sources are unavailable to document answers even if
an old success remains valid. Changed/denied/missing/moved/deleted/incomplete
observations are blocked; a durable signed review-hold marker is additional
defense, not the primary boundary. **Even its first write failing cannot expose
old success**, because pending/completing existed before Graph.

Transient failures now also block document answers, conservatively, while
retaining the historical last-success time. Any publication failure remains
pending/completing. Different runs cannot begin while pending/blocked.
There is no automatic retry, pending clear, source unhold, orphan adoption or
failed-run recovery in this lane. A failed/interrupted pending run needs a
**separately reviewed exact-run recovery**, not a new run. Happy-path weekly
unchanged checks complete normally without a source-clear operation.

Never-renewed sources alone may still use original admission time when no
renewal marker/state/head exists. Once renewal exists, absent/corrupt/inconsistent
state or mismatched completed-state/head/receipt fails closed.

## Document answers

Select required sources, then validate their independent successful check times.
Keep strict **>24-hour warning / >7-day hard stop**; renewal does not advance
document date, original content-review time, version, qualifications or scope.
Prompt/source references carry truthful review/check timestamps; usable draft/
answer comes first, followed by one or two plain-language review/date cautions.

- JAG case checking never renews its historical shared meeting summary.
  Required case+meeting requests refuse when that meeting expires.
- IMAS retains the original partial title and reviewed PDF pages 8, 10, 11, 20
  excerpts. No unattended re-OCR or full PDF replacement.
- No FAQ/folder discovery, Granola read, Launch access or donor-data query change.

## Exact release prerequisites — none provisioned here

The release owner must approve this conservative availability policy and:

- Provision one **new independent random 32–256-character purpose capability**,
  `EMPLOYEE_CAT_REVALIDATION_CAPABILITY`, in approved app/runner secret stores.
  Distinct from `PORTAL_WRITE_SECRET`, `CRON_SECRET`, employee/Microsoft keys.
  Never paste/export it into chat, code, artifacts or logs.
- Separately approve production `EMPLOYEE_CAT_REVALIDATION_ENABLED=1` for the
  narrow begin/completion writes. Purpose-auth GET remains available with that
  write flag off, production only.
- Approve a stable persistent runner-owned mode-0700 directory for
  `EMPLOYEE_CAT_REVALIDATION_STATE_DIR`. Resolve its alias **once**, then pin
  the canonical real path in the wrapper. `/work` is a symlink in this workspace;
  `/work/...` is not the accepted canonical spelling. Use
  `Path(APPROVED_EXISTING_PATH).resolve(strict=True)` during approved setup and
  pin the returned path. Do not silently normalize arbitrary paths at runtime,
  use run-local/temporary storage, create a fresh directory per run, or remove
  journals to bypass uncertainty. The runner creates no state directory itself.

The journal uses an exclusive lock, atomic replacements, file+directory fsync,
and stores only source-free identities/digests, phases, signed confirmation and
returned outcomes—not the capability, Graph observations or source bodies.
Unfinished/blocked prior runs stop all later submits before network work.

## Read-only reconciliation is inspection, NOT recovery

Pause the scheduled task. Verify the old observer actually exited/drained;
cancelling its caller is not proof the in-flight HTTP thread exited. With the
same approved state path/capability, the release owner runs:

```sh
python scripts/renew-dashboard-cat-sources.py --reconcile-run EXACT_UUID \
  --operator "RELEASE OWNER IDENTITY" --observer-stopped
```

The command only GETs
`/api/employee-cat-source-revalidation?client=FIXED_CLIENT&runId=UUID`, authenticates
fresh signed proofs against the journal's exact inventory/request, and records
published/unpublished/no-receipt plus pending/blocked/completed state.

GET authenticates before query/storage, accepts only a fixed client and optional
UUID, verifies original source/payload, current/target receipts, head and renewal
state, and rechecks fences. It cannot list paths, return source bodies or write
anything. It needs no broad Blob/OIDC/service credential.

**GET cannot clear remote pending/blocked state.** Local inspection records a
blocked run as blocked; it does not authorize a new begin while the app reports
unavailable. An unchanged receipt may be published while its completion-state
CAS failed: that is still blocked, not a successful renewal. Corrupt,
inconsistent, stale or wrong-request proofs refuse. Separately reviewed exact-run
recovery is required for pending/blocked failures; no blanket remote unhold.

If begin failed before any remote state committed and signed status proves
there is no pending/blocked state, explicit read-only reconciliation may allow
a new run—there were provably no Graph observations or completion POST.

## Safe pause and rollback restriction

Pause writes with the enable flag **OFF**, retaining the purpose capability
and pending/hold-aware read owner. Removing/rotating the key makes signed state
unverifiable and fails closed; rotation is separately reviewed.

After renewal state exists, **rolling the code/canonical alias back to pre-feature
PR217 is NOT safe**: that old read owner would ignore pending/holds. No such
rollback is claimed tested/safe. Recover fix-forward or through a separately
reviewed guard-preserving release. Never delete markers/journals, rewrite the
old seal, clear corpus pointers, reopen initial admission or alias-rollback to
bypass guards.

## Operator handoff and tests

```sh
python scripts/renew-dashboard-cat-sources.py          # plan only; no Graph/POST
python scripts/renew-dashboard-cat-sources.py --submit # only after approved setup
```

Only fixed `https://www.catapultfr.com/api/employee-cat-source-revalidation` is
used for app requests; redirects are refused. Verify canonical host during
release preflight. Async work budget 240 seconds; an in-flight HTTPS request
has a 45-second timeout and may require that additional bounded drain.

Exit0 is successful unchanged submit (or plan-only, explicitly no renewal).
Exit1 means a returned source failure; exit2 is preflight/auth/age/uncertain write.
Every failure requires owner notification and inspection, never automatic retry.

Parent first independently reconciles actual deployment/configuration/seal/
pointers, tests one exact pending→unchanged completion then all six and normal
authenticated CAT controls. Only then create/test **one** weekly scheduled task
with owner, time zone and failure notification. First run must precede original
expiry with headroom: hard stop is strictly after `2026-12-07T05:26:19.000Z`.
Weekly cadence retains the warning interval and has no failure cushion.

Only affected offline receipt/pending/runner/document/production regressions
and default-target TypeScript checks belong to this revision. Fixtures prove
signed TypeScript→Python begin confirmation and completion/status composition,
interruption, age, alias, first-write failure and failed completion binding.
No provider, configuration, production, schedule, broad smoke/build or live
control test was performed.
