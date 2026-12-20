# CAT reviewed-code release binding

`node scripts/cat-code-fingerprint.cjs` prints the checkout's deterministic 64-character
lowercase SHA256 fingerprint. `--json` also prints its complete sorted file inventory;
an optional checkout directory may precede `--json`. Run after `npm install` using the
reviewed lockfile. No network, Git metadata, timestamp or external data is read.

`next.config.js` computes the same value directly and embeds `CAT_CODE_FINGERPRINT`
as a build constant, including for direct `next build` invocations. Do not configure
that value in Vercel or supply it from a request. Employee shared advice is inactive
if the build fingerprint or deployment SHA is missing/malformed.

## Exact v1 file-set rule

Seeds:
- Every file recursively under `lib/dashboard-cat/` and `lib/shared-advice/`.
- Every `components/dashboard-cat*` file and every file under a matching directory.
- Every `app/**/` route whose containing directory name contains `data-assistant`.
- `app/api/campaign-platform/assistant/route.ts` when present in this checkout.
  This Launch route currently exists only on `campaign-platform-slice`.
- `package.json`, `package-lock.json`, `tsconfig.json`,
  `scripts/cat-code-fingerprint.cjs`, all root `next.config.*`, root middleware
  JavaScript/TypeScript and `vercel.json` when present.

Follow the TypeScript-resolved repository-local import graph from every seed:
imports (including type-only), re-exports, import-equals, import types, literal
dynamic imports and literal `require`. Resolve using this checkout's tsconfig.
Include imported JSON bytes, and hash each file once. External package code is
bound by package/lock bytes rather than local `node_modules`. Unresolved local
imports, nonliteral module loads, parse/config errors and symlinked inputs abort
generation. New matching roots/dependencies are discovered on each build.

Hash the UTF-8 domain `cat-code-fingerprint-v1` followed by NUL, then each sorted
POSIX-relative path, NUL, decimal raw byte length, NUL and unmodified file bytes.
The generator's own bytes are included, so changing this rule invalidates approval.

The actual graph includes CAT's imported `website-knowledge.json` and
`guidance.json` snapshots. Keep them bound: changing the evidence supplied to the
model is a CAT behavior change. Ordinary blog pages/images, `lib/posts.ts` and
`lib/testimonials.ts` are not imported by CAT and are excluded. Updating the bundled
website snapshot *does* require fresh review/binding, even if its source was a blog.
Server-owner imports conservatively include dashboard read/export dependencies;
changes there correctly require a new review too.

## Manifest and audience authority

`releases` may contain full 40-hex deployment SHAs and/or 64-hex CAT fingerprints.
Every entry must have exactly one of those formats. Employee selection matches
either the deployment SHA or its build fingerprint; uncached manifest reads,
revision/content hashes, artifacts, audience, expiry, revocations and final
response rechecks are unchanged. A fingerprint grants no authority without the
separately approved private manifest.

The shared policy's optional fourth argument to `validateManifest` and
`createApprovedKnowledge` supplies the fingerprint (third argument remains the
clock). SHA-only callers retain their prior contract. Launch's separate audience,
policy, prefix, SHA-only runtime caller and ACL checks are not changed or implicitly
authorized by an employee manifest. Its existing facade remains compatible.

After merge approval, independently compute/review the final merge checkout and
rebind the employee manifest to that fingerprint, optionally retaining a deployment
SHA. Preserve the approved passages/artifacts, finite expiry, exclusions and
revocations. This PR does not publish or rebind any manifest. Advice remains
unavailable at an unlisted identity until that separate action.

`catAdvice` telemetry includes both deployment `release` and build `fingerprint`.
Use a real response's request ID and runtime log to verify the active manifest;
a READY build or plausible prose does not prove shared advice was selected.
