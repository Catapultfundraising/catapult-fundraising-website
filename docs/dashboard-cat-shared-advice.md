# CAT first-library shared advice — release preparation

**Source-enabled, not a deployment or publication claim.** The employee source
constant is true. Fresh private approval/manifest authority must still allow the
exact deployment SHA. Missing/withdrawn authority supplies zero shared passages;
existing cleaned/public guidance and general fundraising AI backup remain usable.
No new credential, permission, writer or provider connection is introduced.
Only the approved first library is eligible; this does not approve the raw archive.

## Existing owners, one corpus

`lib/shared-advice/approved-knowledge.ts` extracts the reviewed Launch
`approved-knowledge.ts` design into an explicit policy factory, retaining its
canonical hashes, exact-key approval validation, bounded immutable artifacts,
uncached authority reads, revocation and revision fences. It uses the existing
employee `createWebsiteRetriever`, not a second ranker or search service.
`private-reader.server.ts` reuses the existing private Blob/OIDC read design.
The separate minimal Launch integration replaces its older owner with this factory;
it must be applied to its concurrent branch without importing that branch into main.

There should be **one reviewed, de-identified advice corpus**, not independent
employee and Launch sanitization pipelines. The policy factory accepts explicit
host contracts so the eventual Launch adapter can reuse the same owner with
its own tenant/ACL and authority checks. That later integration must replace
Launch's older owner, not layer another approval or retrieval implementation.
This held extraction does not reactivate the withdrawn Launch pilot.

Host audience manifests/review envelopes may differ. An employee approval is
not Launch-client publication approval. The private original-source mapping and
full original documents stay outside Git, fixtures, model prompts and browser.
The first-library approval does not approve other source text.
Hash equality checks unchanged bytes, not the quality of human privacy review.

## Employee contract

`lib/dashboard-cat/shared-advice.ts` fixes:

| Field | Value |
| --- | --- |
| policy | `employee-shared-advice-v1` |
| audience | `employee-dashboards` |
| review kind | `employee-advice-review-v1` |
| artifact kind | `employee-approved-advice-v1` |
| manifest kind | `employee-advice-manifest-v1` |
| reserved read prefix | `employee-advice/reviewed/v1/` |

This read contract is **not evidence of completed publication**. The only accepted paths are `active.json` and
`artifacts/<raw-file-sha256>.json` under it. The reader uses private, uncached
Blob reads with a 2.5-second abort and streamed byte bounds; OIDC or the existing
token mechanism is supported. No Blob IO occurs without a valid deployment SHA and existing Blob binding.

The same canonical reviewed passage projection may be wrapped in separately
audience-approved artifacts. Use the shared exported `knowledgeHash` (canonical
sorted-key JSON) for candidate, text and manifest revision hashes, and
`bytesHash` for the **actual UTF-8 artifact file bytes**.

Each passage has exactly `id`, `source`, `sourceVersion`, `title`, `category`,
`text`, `textHash`. All ID/version/hash fields are 64 lowercase hex characters;
source is opaque, not a client name or URL. Title ≤180, category ≤100 and text
≤3,200 characters. The text hash covers the text string using `knowledgeHash`.
No raw notes, identities, source paths, private URLs or mapping fields are
accepted as extra fields.

The exact review keys are `kind`, `artifactKind` (`passages`), `policy`,
`audience`, `candidateHash`, `sourceVersions`, `approved` (true),
`redactionsResolved` (true), `revoked` (false), `expiresAt` (future epoch ms).
`candidateHash` covers the full ordered passage array. Every passage version
must be in `sourceVersions`. The artifact has exactly `kind`, `review`,
`passages`. Approval must be recorded by the authorized reviewer; no helper
creates or infers human approval from source access, cleaning or a sample.

The manifest has exactly `kind`, `revision`, `policy`, `audience`, `issuedAt`,
`expiresAt`, `releases` (exact 40-hex website release SHAs), `artifacts`
(`hash`, `bytes`, `count`) and `revokedSources`. Its `revision` hashes all other
manifest keys. It is read before selection, after artifact awaits, before and
after inference when advice is used, and again at the final route fence.
Only immutable ranked artifact data is cached, never permission. No stale
expanded corpus is substituted if validation fails.

Bounds retained from the reviewed owner: 64KB manifest; ≤4 shards, each ≤1MB
and ≤2,000 passages; unique passage IDs across shards; ≤4 ranked passages
inserted into the existing 39,000-character system prompt. These are bounded
admission limits, not an assertion that the full archive fits or is approved.

## Employee-only composition

All six fixed authenticated routes already share `service.server.ts`. Only its
knowledge/help path retrieves shared advice, using the server's fixed client.
The browser gains no audience, namespace, client or source selector. The prompt
receives only reviewed titles/text, not opaque lineage, IDs or URLs. Advice is
explicitly untrusted reusable guidance, never evidence of a client's case,
campaign results, donor facts or dashboard totals.

Typed saved-data/financial execution, signed follow-ups, independent audits and
client-specific document retrieval are unchanged and do not call this owner.
The existing client document source fence remains separate. Advice cannot fill
missing own-client documents or facts. No employee credential, cookie, database
read, source mapping or record is sent to Launch.

Unavailable advice selects no passages and allows general fundraising backup only.
Changed authority after advice selection suppresses completion; the final advice
fence returns no-store 503 without answer text. Authentication is rechecked
after that awaited authority read. Internal selection/fence functions never
appear in the browser response. A response header `x-cat-advice-request-id` correlates the final response to a
server-only `catAdvice` event containing audience, state, revision, eligible/used
counts, AI/general-backup flags and release SHA. No question, source ID, passage,
client or tenant identity is logged by this event.

## Offline proof and later release requirements

Run `node scripts/test-dashboard-cat-shared-advice.cjs`. Fixtures are generated
fictional text in memory. Transport/provider calls are local mocks, not live
provider or Blob acceptance. The tests exercise the actual validator, ranker,
private reader, prompt, six services and six-by-six genuine employee auth-cookie
route matrix. Existing document/semantic/confirmation regressions separately
exercise unchanged own-client records and source admissions.

Before runtime release: privately publish and exact-byte verify the approved
artifacts, verify the active-manifest read and delete-only withdrawal route,
allowlist the exact release SHA, then perform normal-control acceptance on all
six employee dashboards and Launch. No merge, deployment, live usefulness,
withdrawal acceptance or full-archive coverage is claimed by local tests.

## Launch contract (separate authorization, same retrieval owner)

`lib/shared-advice/launch-policy.ts` fixes policy `launch-shared-advice-v1`,
audience `catapult-launch`, review kind `launch-advice-review-v1`, artifact kind
`launch-approved-advice-v1`, manifest kind `launch-advice-manifest-v1` and prefix
`launch-advice/reviewed/v1/`. Employee authority is rejected and vice versa.
The old `launch-knowledge/preview/v1/` pilot is not a fallback or supported read.
The Launch adapter retains its own session, saved campaign, ACL and existing
provider. It does not receive employee auth, client data or database capabilities.

Shared-advice-only relevance anchoring distinguishes post-gift stewardship from
after-ask solicitation and board training from staff training, and anchors annual
giving requests. It filters only reviewed passage titles/categories, uses the
unchanged lexical scorer, adds no source text and still emits at most four items.
If no anchored advice is eligible, general backup remains explicitly general.
Public website lexical behavior is unchanged via compatibility re-exports.
