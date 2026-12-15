# CAT reviewed reusable knowledge: preview source contract

## Status and boundary

This is a **preview-gated** extension of the existing lexical retrieval owner,
not blanket publication of CAT's archive. The accepted 24 guidance topics and
464 website passages remain byte-for-byte unchanged. Own-campaign deterministic
answers and server-side campaign access checks remain authoritative.

Anthony approved the reuse **policy**: general templates, training and public
education; transcript guidance only after human review removes identifying and
confidential context. Client, donor, personnel and business specifics are
excluded entirely. This is not approval of an entire archive, an automatic
redaction result, or a new source integration.

## One export gate

`approved-knowledge.ts` owns exact-key approval, audience, policy, hash, source
version, expiry, redaction resolution and revocation validation. The restricted
`scripts/export-approved-knowledge.cjs` uses it for existing guidance/website
projections and new passage shards. It requires explicit input, review and output
paths; rejection never replaces an existing artifact. It cannot create approvals,
discover private sources, contact providers or publish remotely.

Restricted local Python exporters invoke that same gate. They require an explicit
review/output/CLI path; bind review source versions to current input byte hashes;
refuse unapproved topics or unresolved/missing website redaction coverage. Website
export is cached-redaction-only, never an implicit AI call. These operator tools
live outside this repository and are supplied separately for source review.

A review binds `candidateHash` to canonical JSON (sorted object keys, original
array order). New passages have opaque 64-hex IDs/source IDs/source versions and a
`textHash` of the canonical JSON string. The private reviewer maintains the raw
source-to-opaque-ID mapping **outside this repository, browser and model prompt**.
Hash equality proves unchanged reviewed bytes, not that a human privacy review
was correct. The human review must verify absence of identifying context.

## Concrete read-only authority adapter

The existing private Vercel Blob SDK/OIDC capability is the preferred adapter:
`get(..., {access:"private", useCache:false})`, supporting the site's existing
`BLOB_STORE_ID` OIDC or token authentication. No new credential, principal,
provisioning, environment setting, writer or admin API is added.

Only these paths are accepted:

* `launch-knowledge/preview/v1/active.json`
* `launch-knowledge/preview/v1/artifacts/<raw-file-sha256>.json`

The active manifest is an exact-key, expiring, audience/policy-bound record with
its own canonical revision hash, explicit allowed website release SHA(s), bounded
artifact hashes/lengths/counts and revoked opaque source IDs. Read limits are
64 KB per manifest, at most four immutable shards, 1 MB/2,000 passages per shard,
3,200 characters per passage. These are deliberate bounded first-release limits,
not a claim that the entire historical archive fits or is approved.

The active manifest is read uncached before retrieval, after artifact awaits and
after AI completion. Only validated lexical indexes are cached by revision, with
the earliest review/manifest expiry. Changed/revoked/expired/unreadable authority
fails closed for expanded passages; a response using them is suppressed if its
revision cannot be re-confirmed after generation. It never serves a stale-last-good
expanded corpus. Private Blob writes/manifest mutation are exclusively a future
authorized operator action; this code does not invent a client administrator
publication role or an unauthenticated upload path.

Selection reuses `createWebsiteRetriever`; at most four diverse passages enter
the existing 39,000-character prompt budget. Only reviewed title/category/text
enter the model, never opaque source hashes or original provenance. Internal trace
contains revision/eligible count/opaque used IDs, not source text. The model is
explicitly prohibited from claiming full archive access/coverage.

## Exact remaining activation permission

Runtime is source-enabled only for Preview on `campaign-platform-slice`, with
existing storage auth and a valid current SHA explicitly allowed by the active
manifest. Production/other branches/missing auth or SHA perform zero Blob calls.
Real passage publication remains a separately controlled operation:

1. A named, small real candidate is privacy/context reviewed; exact candidate and
   source-version hashes/audience/expiry are explicitly approved.
2. The existing private store, exact reserved preview namespace, authorized
   publication/revocation operator, and ability to replace the active manifest
   uncached are confirmed. Installed SDK/auth support is not proof of actual
   namespace rights or a successful private read.
3. Artifact/manifest publication is separately approved and performed by that
   operator, including release binding and a reviewed revocation process. Do not
   roll back a manifest to re-enable revoked sources without fresh explicit review.
4. Perform a bounded real private read/retrieval/withdrawal acceptance check.
   After withdrawal, require fresh parent review before re-enabling publication.

This source enable does not authorize broader publication, raw archive export/
reindex, integration pulls, SQL, configuration changes or production release.
Separately approved private publication/use/withdrawal evidence stays outside
the repository. An absent/unapproved/revoked active manifest cannot
supply expanded passages; report source readiness and live publication separately.
