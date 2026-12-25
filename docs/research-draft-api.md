# Research Draft API: opt-in review branch

**Not activated or merged.** The default Create PIR task and legacy profile behavior
remain unchanged when `RESEARCH_DRAFT_API_ENABLED` is absent. No task skills/routines,
credentials, storage objects or deployment configuration were provisioned.

## Implemented

- Additive Individual/Foundation POST, ID GET/PATCH and ID/PDF GET endpoints.
- Strict schema/portal-key mappings; Draft-only machine writes; blank lead email;
  no email or paid-provider dependency; immutable record type; internal audit/revisions.
- Rich-text and line-break preservation, list replacement, scalar/image clearing,
  helper-block replacement, inverted first-save stars and current-builder currency totals.
- Foundation address arrays, executive contacts, numeric-star fallback, capacity metadata,
  paid/future-payment grant ordering/prefixes and optional narrative helpers.
- Canonical actual-body idempotency receipts, shared 60/minute/key counters, quoted
  If-Match, competing-edit protection and no-op PATCH.
- Bounded 25 MiB streaming request bodies and 8 MiB base64 images. JPEG normalization
  uses the actual Individual builder's 1000-pixel / quality 82 settings, a white
  background and a 40-million-pixel decode ceiling. Image byte/type mismatches reject.
- Reuse of unchanged real PDF owners, current saved revision only, no email/save call,
  private no-store responses and revision/status QA headers.

## Concrete persistence and normal portal integration

With the feature flag absent, new endpoints return 404 and the legacy store owners do
no API-ledger I/O. With the flag explicitly `true`, runtime binds `draftBlobStore()`:
the private Blob ledger `research-draft-api/v1/ledger.json`. There is no in-memory
production fallback and no reuse of the legacy two-write save for API records.

One conditional ledger write atomically commits API records, their list/index, revisions,
idempotency receipts and rate counters. The adapter uses the canonical HEAD ETag unchanged,
bounded uncached byte reads, digest/HEAD verification and CAS retries. A 32 MiB ledger
ceiling fails closed before writing. The provider's CDN GET validator is not used as
the write precondition. Missing storage credentials/errors fail closed.

The legacy owner bridge is gated by that same flag:

- `getProfile`: API-owned IDs load from the ledger; all other IDs use legacy storage.
- `listProfiles`: union the API-owned list with the legacy index without rewriting it.
- `saveProfile`: only an already API-owned ID uses the coordinator; ordinary new and
  existing legacy profiles retain their original save path. Human status changes are
  permitted in the normal UI and atomically advance the revision. API access to a
  promoted non-draft subsequently returns 409.
- Human builder loads include reserved data marker `__draftApiRevision`. Only API-owned
  save responses include `apiRevision`; the two forms conditionally refresh that marker.
  A stale/missing marker rejects with 412. Two sequential stale tabs cannot silently
  overwrite each other. API-tagged saves cannot fall back to creating a legacy copy if
  the feature is disabled or the API record is missing.
- Human data is reconciled back to canonical API fields on save. A later PATCH updates
  only effective mapped changes, preserving unrelated human rich text and future fields.
- With the bridge enabled, deleting an API-owned record through the existing UI returns
  explicit 409 `api_delete_held`. Legacy deletion is unchanged, including retained
  orphan data. API profiles are unavailable while the feature is disabled.
- Only for API-tagged records, a failed human save stops that Generate PDF attempt,
  rather than rendering/emailing an uncommitted stale body. Untagged legacy PDF/save
  behavior and the actual PDF/mail owners remain unchanged.

## Authentication and operational setup (not performed)

Set `RESEARCH_DRAFT_API_KEYS` to a JSON array of one or two objects with:
`id`, `salt` (16 random bytes as 32 lowercase hex characters),
`hash` (32-byte scrypt output as 64 lowercase hex characters), and `scopes`.
Derivation is Node's default `scryptSync(rawKey, Buffer.from(salt,"hex"),32)`.
Bearer values are 32-256 URL-safe alphanumeric/hyphen/underscore characters. Only
hashes belong in server configuration; callers keep their key in a vault.

Scopes are `research:draft:create`, `research:draft:update`, `research:draft:read`.
Both active hashes are checked and configuration is reread per request. HTTPS required.
Use the existing private Vercel Blob store credentials/OIDC capability; no new service
or subscription is required by the code. Neither flag nor key configuration was changed.

Before authorizing activation:

1. Review ledger capacity/retention against expected profile/image volume. This small
   bounded single-ledger release is not an unlimited image-heavy archive.
2. Exercise real provider create/CAS errors and post-commit/network uncertainty in an
   explicitly authorized nonproduction store. Synthetic tests exercise the concrete
   transport but are not a substitute for provider integration testing.
3. Configure authoritative deployment-independent key revocation and trusted-edge
   invalid-key abuse throttling if immediate global revocation is required. Environment
   changes alone cannot revoke already deployed immutable Vercel URL snapshots.
4. Walk the normal My Profiles/open/edit/save/approval/PDF path in an authorized
   nonproduction environment with the product's own controls. No such live walk has
   occurred; mocked HTTP-owner tests do not establish a deployed feature as live.

## Intentional deviations and remaining limitations

- **Standing stars-only rule wins:** raw Catapult tiers are internal metadata, never
  auto-printed under stars or in financial narratives. Rich-text fields containing raw
  tier tokens reject with instructions to use `rating.catapult_rating`. Internal tier
  metadata is removed before the new PDF adapter invokes the unchanged renderer.
  Foundation uses `(N of 5 Stars)`, not unsupported star glyphs.
- Remote HTTPS image URLs reject; callers must supply base64. No SSRF-sensitive
  DNS/redirect/egress setup was introduced. Foundation square-logo browser compositing
  is not reproduced; logos normalize onto white.
- Only current revisions retained; another requested PDF revision returns 422.
  Optional Corporate endpoint is omitted. Read responses echo normalized canonical
  API fields; not every omitted optional builder default is echoed until a human save.
- Filenames retain the existing space-separated rule, not the spec's underscore example.
- Hosting may impose a body limit below the 25 MiB handler limit, notably Vercel ingress.
- A record/replay/rate ledger is bounded at 32 MiB. Full/changed/corrupt storage fails
  closed. Under contention a stable-read/CAS failure can return an error rather than
  silently overwrite; read back and use the original idempotency key for reconciliation.
- A post-commit network failure cannot honestly promise “nothing saved.” The API returns
  safe reconciliation guidance rather than raw provider messages. Do not blindly replay.
- Human UI can intentionally promote a record and add a lead email as it does today.
  Machine API calls always force Draft and blank lead email and never send mail.

## Verification commands

```
npx tsx scripts/test-research-draft-api.ts
node scripts/test-research-draft-bridge.cjs
node scripts/test-research-draft-pdf.cjs
node scripts/test-pir-stars-only.cjs
npx tsc --noEmit --pretty false
npm run build
```

The bridge test exercises the actual legacy store, existing save/delete HTTP owners,
new handler and concrete Blob adapter with a synthetic provider at the SDK seam.
It proves flag-absent legacy preservation, My Profiles/read visibility, canonical
human roundtrips, stale tabs, competing human/API writes and approval races.
No actual Blob write, deployed authenticated request, paid call or production change
has been performed. There is no `npm test` full-suite entry. The existing `npm run lint`
opens first-time interactive ESLint setup; no global lint configuration was added.
