# Research Draft API: review-only implementation

**Not activated, not deployed and not a complete production feature.** Existing Create
PIR tasks, skills, routines, routes, forms, profile saves and PDF defaults are unchanged.
All files in this change are additive. No credentials or infrastructure were provisioned.

## What is implemented

- Four new route files expose Individual/Foundation POST, ID GET/PATCH and ID/PDF GET.
- Strict schema validation and portal-key mapping, rich-text/newline preservation, arrays
  replacing lists, scalar/image null clearing, computed Individual totals matching the
  current builder, first-save inverted star codes and optional internal tier metadata.
- Foundation address arrays, executive contact composition, numeric star fallback,
  future-payment grant prefixes, capacity metadata and replaceable narrative helpers.
- HTTP errors, bounded streaming 25 MiB bodies and 8 MiB images, JPEG normalization
  using the actual Individual builder's 1000-pixel / quality 82 settings, pixel limits,
  canonical-body idempotency, shared rate counters, quoted If-Match and no-op PATCH.
- Scoped Bearer authentication with up to two salted scrypt hashes, and HTTPS checking.
  Config format is `RESEARCH_DRAFT_API_KEYS`, a JSON array of objects with `id`,
  `salt` (16 random bytes as 32 lowercase hex characters), `hash` (32-byte scrypt
  digest as 64 lowercase hex characters), and `scopes`. Hash derivation uses Node's
  default scrypt parameters: `scryptSync(rawKey, Buffer.from(salt,"hex"),32)`.
  Caller bearer values are 32-256 URL-safe alphanumeric/hyphen/underscore characters.
  Only hashes belong in server configuration. No key-generation or provisioning action
  has been performed. Synthetic test values are not real credentials.
- Current-revision PDF adapter invokes the existing render owners directly, with no
  save or email path. Cache prevention and revision/status response headers are added
  only on the new endpoints.

## Two independent holds

1. `RESEARCH_DRAFT_API_ENABLED` is unset/off by default, giving 404.
2. Even with that flag and a valid scoped key, runtime dependencies deliberately contain
   **no store**, giving 503 `activation_required` before any write or renderer call.
   There is no environment switch that binds a store.

Do not remove this hold by calling the legacy `saveProfile`. Its unconditional
profile write followed by a separate shared-index write cannot satisfy this contract.
Human saves also lack revision coordination. Merely adding a lock in the new API would
not protect against those existing writers.

## Concrete proposed atomic adapter, separately held

`store.ts` implements an optimistic transaction coordinator against a CAS transport.
`blob-proposal.ts` supplies a concrete private Vercel Blob transport at the NEW path
`research-draft-api/v1/ledger.json`. One conditional ledger write commits records,
the API-owned list/index, revision metadata and idempotency receipts together. It uses
the provider's canonical HEAD ETag unchanged, verified uncached bytes, a second
digest/HEAD check, bounded reads and a 32 MiB ledger ceiling. It never writes the
legacy `research-profiles/index.json` or legacy data paths.

This is proposal code, not a production-backed integration. It is NOT imported by
runtime routes. The transaction coordinator is tested with a deterministic CAS
transport, including conflicts and competing edits. The actual Blob transport has
not been exercised against a provisioned store; provider error/commit ambiguity,
bootstrap collisions and operational bounds require a separately authorized review.
No credentials, Blob objects or database tables were created.

### Smallest later existing-owner changes

These changes are **not in this PR** and require separate approval because the current
request explicitly preserves the save workflow:

1. In `getProfile`, check the new atomic ledger for API-created IDs, otherwise retain
   the unchanged legacy read path.
2. In `listProfiles`, union the ledger's API-created index with the existing index
   without rewriting that shared index. Keep legacy records in legacy storage.
3. In `saveProfile`, route only IDs already owned by the API ledger through the same
   CAS coordinator. Human edits/status changes must atomically increment the revision,
   update timestamps and replace/reconcile canonical API fields. Never copy an API
   record to legacy storage. Define deletion visibility with the same owner before
   allowing existing UI deletion of these new records.
4. Add focused real-owner UI/API race tests, especially a human approval during a PATCH,
   and two stale human tabs. Canonical API fields must be regenerated/reconciled on
   human saves so a subsequent PATCH cannot restore stale values.
5. Review/engine-test Blob's actual CAS errors and post-commit uncertainty. Choose a
   scale/retention strategy: this bounded single-ledger proposal is intentionally not
   suitable for an unlimited archive of image-heavy profiles or idempotency receipts.
6. Use an authoritative, uncached key registry if immediate revocation across already
   deployed immutable URLs is required. Environment changes alone cannot revoke old
   Vercel deployment snapshots. Add invalid-key abuse throttling at the trusted edge.
7. Only after the bridge, data-integrity/revocation reviews and explicit activation
   approval, bind the store in `runtime.ts` and configure a nonproduction environment
   for the normal My Profiles/create/open/edit/PDF acceptance walk.

## Intentional deviations and remaining limitations

- **Standing stars-only rule wins:** raw Catapult tier codes remain internal metadata.
  They are never auto-appended below stars or into Foundation financial narratives.
  Rich-text fields containing raw tier tokens are rejected with instructions to use
  `rating.catapult_rating`. The API PDF adapter removes internal tier metadata before
  invoking the renderer. Foundation uses `(N of 5 Stars)`, not unsupported star glyphs.
- Remote HTTPS image URL intake is held, not fetched. Supply base64 image objects.
  This avoids introducing SSRF-sensitive DNS/redirect/egress configuration without
  authorization. Logos are normalized on white, but the Foundation browser's separate
  square-compositing behavior is not reproduced.
- Only current revisions are retained; requesting a different PDF revision returns
  422. The optional historical-revision feature and optional Corporate endpoint are
  omitted. New read responses include normalized submitted API fields plus metadata;
  omitted optional builder defaults are persisted in `data` but are not all echoed.
- Filenames come from the existing render owner, retaining the standing space-separated
  naming rule rather than the specification's underscore example.
- Existing renderer dependencies (including remote branding assets) and default PDF
  behavior remain untouched. Infrastructure may impose a body limit below 25 MiB
  (notably Vercel's function ingress); no hosting-limit changes are included.
- Unknown/forbidden fields are rejected before profile writes. After an uncertain
  storage/network failure, the API reports reconciliation guidance rather than falsely
  promising that no commit happened. Never blindly retry without read-back or the
  original idempotency key.
- No live My Profiles visibility, normal-builder editing, live authenticated requests,
  paid provider integration or deployment has been verified. These cannot pass while
  the integration holds remain in place.

## Focused checks

`npx tsx scripts/test-research-draft-api.ts`

Exercises the real HTTP handler/model/coordinator using synthetic data and no external
storage. `node scripts/test-pir-stars-only.cjs` remains the existing renderer regression.
There is no `npm test` full-suite command in this repository; do not run unrelated
standalone integration scripts blindly against production-connected resources.
