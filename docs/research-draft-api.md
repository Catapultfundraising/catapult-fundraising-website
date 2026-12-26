# Research Draft API: opt-in operation and release notes

The feature is off unless `RESEARCH_DRAFT_API_ENABLED=true`. With the flag absent,
new endpoints return 404 and legacy profile owners perform no API-ledger I/O.
No Create PIR task skill or routine is changed. Production activation is a separate
operator action, not a consequence of these instructions.

## Implemented

- Individual/Foundation POST, ID GET/PATCH and ID/PDF GET endpoints under
  `/api/v1/research/drafts`.
- Strict schema/portal-key mappings; Draft-only machine writes; blank lead email;
  no email or paid-provider dependency; immutable type; internal audit/revisions.
- Rich text/newlines, list replacement, scalar/image clearing, helper replacement,
  inverted first-save stars and current-builder currency totals.
- Foundation address arrays, contacts, numeric stars, capacity metadata and
  paid/future-payment grant distinction.
- Canonical actual-body idempotency receipts, shared 60/minute/authenticated-key
  counters, quoted If-Match, competing-edit protection and no-op PATCH.
- Bounded 25 MiB streaming request bodies and 8 MiB base64 image inputs. JPEG
  normalization uses the Individual builder's 1000-pixel/quality-82 settings,
  white background and 40-million-pixel decode ceiling.
- Unchanged PDF owners, current saved revision only, no email/save call in the
  API PDF path, private no-store responses and revision/status headers.

## Persistence and portal integration

The enabled runtime binds a private Blob ledger at
`research-draft-api/v1/ledger.json`. There is no in-memory production fallback
and no use of the legacy two-write save for API-owned records.

One conditional ledger write atomically commits API records/index, revisions,
idempotency receipts and rate counters. The adapter uses unchanged canonical HEAD
ETags, two uncached byte reads, size/path/digest verification and CAS. It never uses
the CDN GET validator as the write precondition. Only canonical-generation movement
during read is retried, within the coordinator's eight-attempt total budget.
Exhaustion returns 503 `store_busy`. Stable-token integrity failures, provider
faults and ambiguous writes are not blindly retried.

The same flag enables the portal bridge:

- `getProfile`: positively known untagged legacy envelopes load from their dedicated
  data path without reading the API ledger; other IDs require API ownership lookup.
- `profileListing`: union legacy/API lists with explicit `apiProfilesUnavailable`
  metadata on API failure. My Profiles displays an incomplete-list warning and
  retains usable legacy entries. The strict `listProfiles` interface rejects a
  partial result, so callers must explicitly opt into availability metadata.
- `saveProfile`: already API-owned IDs use the coordinator; new no-ID and existing
  legacy records retain their legacy save path. Human promotions are permitted and
  advance revision; subsequent API access to non-drafts returns 409.
- Human loads carry `__draftApiRevision`. Only API-owned saves return `apiRevision`;
  builders refresh it conditionally. Stale/missing markers reject with 412.
  API-tagged saves cannot fall back into legacy copies when disabled or missing.
- Human edits reconcile to API fields; later PATCH preserves unrelated human fields.
- API-owned UI deletion returns 409 `api_delete_held`; legacy deletion retains its
  existing orphan-data behavior. API profiles are unavailable while disabled.
- Failed API-tagged human saves stop that Generate PDF attempt. Untagged legacy
  save/PDF behavior and actual PDF/mail owners are unchanged.

**Flag-ON failure isolation:** genuine untagged legacy records use their existing
data namespace as ownership proof for read/save/delete, independently of API
ledger availability. New no-ID legacy saves also do not read the API ledger.
Incoming API revision markers always force the API path, including stale markers;
they cannot be erased by a legacy lookup. Unknown IDs do not fall back if API
ownership lookup fails. Missing ledger is an empty state and does not bootstrap
a read-time write. A failure of the legacy store itself is not bypassed.

The list HTTP route preserves known legacy entries on API corruption/outage/size
errors and explicitly marks the result incomplete. Empty-state copy does not claim
there are no saved profiles when API records could not be loaded. A separate,
preexisting dashboard wealth-reference consumer uses the strict list interface and
its existing error-to-no-reference handling; it does not receive partial results.

## Credentials, ingress and revocation

`RESEARCH_DRAFT_API_KEYS` is JSON containing one or two objects:
`id`, `salt` (16 random bytes, 32 lowercase hex characters), `hash` (32-byte scrypt
output, 64 lowercase hex characters) and `scopes`. Derivation is Node's default
`scryptSync(rawKey, Buffer.from(salt,"hex"),32)`. Bearers are 32–256 URL-safe
alphanumeric/hyphen/underscore characters. Store only hashes in server config;
generate and deliver raw keys through an approved secure integration/vault, never
source, chat, URLs, command logs or a code worker.

Scopes: `research:draft:create`, `research:draft:update`, `research:draft:read`.
Both active hashes are checked; HTTPS is required. Use the selected private Blob
store's existing supported OIDC/credential flow. Never change `BLOB_STORE_ID`
globally to a separate API store: legacy profiles use that same selector.

Configuration is read on each request **from that deployment's environment**.
Changing/removing a hash or flag and rebuilding affects the new deployment, not
older immutable deployments holding an older snapshot. Alias movement alone does
not revoke their direct URLs. For a compromised key: stop callers, rotate securely,
replace current deployments, inventory and retire/protect every still-accessible
deployment containing the old hash, then verify old-key rejection at each relevant
origin. Do not declare global immediate revocation based on an env edit alone.
No deployment-independent revocation service is implemented.

The 60/minute limiter runs **after authentication**, so it protects authorized
usage, not invalid-key traffic. A syntactically valid invalid bearer performs up
to two synchronous scrypt checks before rejection. It performs no ledger I/O but
still consumes function/CPU capacity. There is no checked-in pre-auth/IP/global
throttle for these routes, and this code does not establish the project's managed
Vercel firewall settings. Verify available trusted-edge abuse controls and cost
alerts before broad exposure; do not describe per-key rate limiting as DoS
protection. Preview Vercel SSO protection is separate from application Bearer auth;
external production integration must be verified without relaxing unrelated access.

## Capacity and recovery

This is a small, bounded single-ledger design, not an unlimited archive:

- The full JSON ledger is limited to 32 MiB before replace; reads above that bound
  fail closed. An exactly full but valid ledger may still be readable while a
  subsequent counter/profile write fails. Hosting ingress may impose a request
  limit smaller than the handler's 25 MiB.
- All API records, inline image data and idempotency receipts remain in that object.
  Images/fields can occur in both canonical fields and portal data, and a create
  receipt repeats response fields. The 8 MiB input-image allowance is not a promise
  that multiple such images fit after projection or that many profiles fit.
- Each read verifies the whole ledger twice; every authenticated API call updates
  the shared rate counter, including GET/PDF. PATCH uses multiple transactions.
  Growing ledger size increases bandwidth, serialization/memory and contention.
- No automatic compaction, receipt expiry, record retention/deletion or monitoring
  is implemented. API-owned delete is deliberately held. Suitability depends on
  measured serialized size and workload, not the legacy store's total object count.

For a small controlled pilot, keep access to intended callers, measure ledger size
and request cost, favor modest/no images, and define a pause threshold well below
32 MiB with an operator responsible for it. High-volume/image-heavy use or indefinite
retention needs a separately reviewed storage design; do not fill the ledger and
expect automatic cleanup. No measured production workload/capacity guarantee exists.

Rollback without data loss:

1. Pause API callers. Reconcile any uncertain accepted writes by GET/original
   idempotency key; never assert that a timed-out write saved nothing.
2. Under the normal approval process publish a deployment with the flag absent/false
   (or restore the previous known-good legacy deployment). This restores legacy-only
   access, but API-owned profiles disappear from the list until re-enabled.
3. Preserve the ledger and store configuration. Do not copy API records into legacy
   storage, delete the ledger, or blindly restore an old ledger over newer commits.
4. Flag/config rollback does not disable older immutable deployments. Retire/protect
   affected deployments separately if API access must actually stop everywhere.
5. For ledger repair/capacity recovery, retain exact original bytes and reconcile
   all accepted writes before any separately approved CAS-safe maintenance.

## Verified evidence and remaining gaps

The synthetic bridge test uses the actual legacy store, existing save/delete HTTP
owners, new handler and concrete Blob adapter at the SDK seam. It covers:

- Flag absent: legacy get/list/save/delete with zero ledger I/O.
- Flag ON: new legacy create/read/list/update/delete with missing, empty and populated
  API ledgers; original status/type/lead/custom fields/createdAt/orphan behavior and
  unchanged API ledger. Corrupt/unavailable/oversized API-ledger tests prove usable
  known legacy records and explicit partial-list metadata. Unknown/API-tagged IDs
  still fail closed with zero writes and no legacy copies.
- Human roundtrips/stale tabs, approval races, four canonical-read contention schedules,
  bounded retries, integrity failures and ambiguous accepted writes without replay.

An approved isolated Preview/private-store pass exercised both API creates/reads,
idempotency, revision/no-op/stale PATCH and PDFs at `a79fcb3`. Its simultaneous
Bearer PATCH returned 200/500, with exactly one winning revision and no overwrite.
At `7d45967829bd704b3bc5fdc3029bda0a0236fc8e`, deterministic handler/adapter tests
return 200/412 for that reproduced read-contention mechanism.

The same `7d45967` Preview was then tested through normal authenticated application
controls: both types saved/reopened/generated PDFs; concurrent browser saves
returned 200/412 and preserved exactly the winner; Sent for Approval and Approved
persisted with no email. Direct Bearer API contention has not been live-rechecked
at the fixed commit. Do not relabel the older API result as a passing rerun.

No production activation is established by this document. Release/configuration
scope and any remaining operational risk acceptance belong to the release operator.

## Intentional deviations and limits

- Raw Catapult tiers remain internal, never auto-printed under stars/narratives.
  Tier tokens in narrative input reject; internal tier metadata is removed before
  API PDF rendering. Foundation uses `(N of 5 Stars)`.
- Base64 images only; remote URLs reject. Foundation square-logo browser compositing
  is not reproduced; normalized logos use white.
- Current revisions only; another PDF revision returns 422. Corporate is omitted.
  Not every omitted optional builder default is echoed until a human save.
- Filenames retain space-separated naming, not the specification's underscores.
- API response links use the canonical production host. Isolated Preview tests
  explicitly used their verified Preview origin rather than following those links.
- Foundation's existing address editor is single-line. Leaving a multiline address
  untouched preserves it through save/PDF; editing that control is not covered.
- Human users can intentionally promote/add a lead email; machine writes remain
  Draft-only/blank lead and never send mail.

## Verification commands

```sh
npx tsx scripts/test-research-draft-api.ts
node scripts/test-research-draft-bridge.cjs
node scripts/test-research-draft-pdf.cjs
node scripts/test-pir-stars-only.cjs
npx tsc --noEmit --pretty false
npm run build
```

The API groups, PDF renders, existing PIR regression, default-target TypeScript
and Next build passed for the implemented runtime; focused bridge checks were
extended for the release review. There is no `npm test` entry. Existing
`npm run lint` requires first-run interactive ESLint setup; no lint configuration
was added. No paid calls or email were used for verification.
