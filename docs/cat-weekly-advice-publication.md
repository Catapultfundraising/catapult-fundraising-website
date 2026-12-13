# Held weekly anonymous-advice publication

This is an employee-advice receiver, **not activated**, not a source collector or
client-document renewal lane. It never fetches originals, transcripts or Graph.
Launch is a separate audience and release authority, not enabled here.

## Callable interface

`POST /api/employee-cat-advice-publication`, JSON with exactly:

```text
{
  kind: "cat-weekly-publication-v1",
  baselineHash: SHA256(actual current active.json bytes),
  release: exact 40-character application commit,
  manifest: canonical-base64(exact successor manifest bytes),
  artifacts: [canonical-base64(exact artifact bytes), ...],
  reviewReceipt: null | reviewed receipt below
}
```

`packageHash` is SHA256 of the existing knowledge owner's canonical encoding of
the **actual entire body**, never a caller's claimed digest. Each artifact and
manifest passes the existing audience policy and byte/count/hash limits. Two to
four artifact slots; first two artifact byte hashes/descriptors remain unchanged.
Every existing passage ID and every field remain identical. Consolidated tail
review expiry cannot exceed the earliest prior review or manifest expiry.
Manifest expiry and revokedSources must stay exactly unchanged. There is no
release allowlist carry-forward: proposed releases must equal `[actualRelease]`.

Dedicated bearer capability only. No cookies, CRON_SECRET or case-renewal key.
Missing `CAT_ADVICE_PUBLICATION_ENABLED=1` denies POST before any storage/body read.
GET is read-only and available with the dedicated capability while writes are
paused, including after approval expiry:

```text
GET /api/employee-cat-advice-publication?manifestHash=<SHA256 successor bytes>
```

GET returns `{state:"current"|"not_current",manifestHash}` or `unconfirmed`.
It does not dispatch a POST, clear a hold, renew anything or adopt an orphan.

## Independently installed server authority

Only final human activation may provision the dedicated capability, enable flag
and independent private Blob authority document. No setup or activation was performed.
Both modes bind the server's actual `VERCEL_GIT_COMMIT_SHA` **and unique**
`VERCEL_DEPLOYMENT_ID` (`dpl_...`), not just a commit or branch alias.
### Implemented non-self-referential installation

The receiver derives exactly this private Blob path from its platform runtime
deployment ID, never a request parameter, header, alias, or environment policy:

`employee-advice/publication-policy/v1/<runtime dpl_ID>.json`

This namespace is outside `employee-advice/reviewed/v1/`, so no corpus artifact
slot or consumer reader changes. The installed Blob SDK uses existing OIDC
credential resolution. The receiver has **no authority-document write or install
endpoint**, and `CAT_ADVICE_PUBLICATION_APPROVAL` is ignored.

Bounded activation procedure, to be executed only after exact final approval:

1. Provision the purpose capability and default-off-to-on flag only as separately
   approved for the reviewed release. Deploy it by the separately approved
   normal process. With no policy object it still refuses every publication.
2. Obtain the completed deployment's immutable `dpl_...` identity and commit
   from the authenticated platform owner. Independently verify both against the
   reviewed release and expected audience/store. Do not copy either from a
   publication caller or use an alias as identity.
3. Prepare a <=8192-byte JSON file containing exactly one of the policy objects
   below, with those independently verified release/deployment values and
   explicit bounds. Independently review its exact bytes/hash and authority.
4. Through the separately approved official private Blob storage controls,
   create exactly that deployment's path with the reviewed bytes, no random
   suffix and private access. This happens **after** the deployment exists and
   does not change its code, environment snapshot or deployment identity.
5. Independently download/verify that exact private object before the separately
   approved acceptance POST. No receiver/body/caller can install it.

Every authorized POST reads that fixed object uncached, private, with a2500ms
timeout, fatal UTF-8 decoding, exact pathname/returned-size checks, and an8192
byte streaming ceiling. Invalid/missing/wrong-identity objects refuse publication.
The default-off flag and purpose capability are checked **before** body, policy
or corpus storage access. A new same-SHA deployment chooses a different absent
path and cannot inherit old authority.

Immediately before each provider upload/CAS, after awaited metadata, the receiver
reads the policy again and requires identical exact bytes, then rechecks the
absolute expiry. Withdrawal, any byte change or expiry blocks the next write.
Exact reviewed withdrawal is deletion of that deployment's policy object through
the separately approved official storage owner, plus read-only absence check;
it never restores a manifest or revokes already accepted content. An already
accepted in-flight provider write can still need reconciliation. Expiry alone
is not operator revocation. Review every previously authorized deployment path
separately; changing the current alias or environment does not withdraw them.

One-release exact mode, useful for first controlled acceptance:

```text
{packageHash, baselineHash, release, deployment, notBefore, expiresAt}
```

Times are positive safe-integer epoch milliseconds, ordered, at most 15 minutes.
The approved hash binds the whole actual request, including receipt.

Recurring installed-policy mode, **not per-week environment reapproval**:

```text
{
  mode:"recurring", policyVersion:"cat-weekly-append-v1",
  release, deployment, notBefore, expiresAt, maxAdditions, maxBytes
}
```

`maxAdditions` is 1..200; `maxBytes` is 1..2,800,000 total decoded manifest and
artifact bytes, including retained artifacts. HTTP JSON is bounded to 4,000,000
UTF-8 bytes, below the platform request ceiling. Policy expiry cannot exceed the
current manifest's unchanged expiry. Recurring operation stops at that expiry
or any application/deployment change. It cannot renew its own authority.
The actual current baseline and its ETag are read and validated every attempt;
CAS permits only one competing transition, without deleting active.json.

In recurring mode the separately approved trusted pipeline operator capability
carries authority to submit already reviewed anonymous additions within these
bounds. Its receipt must have exactly:

```text
{
  kind:"cat-weekly-full-source-review-v1",
  payloadHash, candidateHash, sourceVersions, reviewedAt,
  completeSource:true, independentAudit:true, privacyCleared:true,
  meaningCleared:true, currentLibraryCompared:true, invalidatedSources:[]
}
```

`payloadHash` hashes canonical body **without** `reviewReceipt`. `candidateHash`
hashes the ordered newly added passages only. `sourceVersions` is the sorted
unique exact set of added source-version hashes. `reviewedAt` must be within the
last 24 hours, never future. Empty additions are refused. Extra keys, private
fields, malformed hash/string arrays and any invalidated source are refused.
Receipt assertions are an explicit trust in the separately reviewed pipeline
operator, not cryptographic proof that a human or auditor read a source.
The independently audited pipeline protocol must be part of final activation
approval; do not issue this capability to an unreviewed caller.

## Outcomes, concurrency and interruption

Success: HTTP200 `{state:"published", revision, packageHash}`. An exact current
manifest match is read-only reconciliation and returns `already_current`, after
checking the requested actual artifacts. That proves current bytes, **not**
historical dispatch/acceptance of a particular review receipt.
Immutable artifact uploads are create-only. Existing hash paths must contain the
same bytes. Provider failures/collisions stop; there is no automatic write retry.
HEAD-before/read/HEAD-after verifies the active snapshot, using the SDK's
unchanged canonical HEAD ETag for `ifMatch`. No weak-ETag stripping.
Authority is rechecked after awaited validation and provider metadata, directly
before each upload/CAS. Failed CAS cannot overwrite a competing publication.
An artifact can be orphaned after interruption; it grants no manifest authority.

HTTP409 is always `refused_or_unconfirmed`: CAS may have completed before a lost
response. Keep the durable pipeline intent, GET the exact successor hash, and
stop for reconciliation. Never blindly replay POST or restore an older pointer.
No automatic rollback, expiry extension, fallback-manifest restoration, marker
deletion or whole-source unhold is provided.

## Changed/deleted sources and known limits

Existing retrieval's `revokedSources` matches **passage.source**, not version.
This append-only lane cannot safely replace such a source or change revocations.
If discovery detects a changed/deleted previously published source, the parent
must stop publication and alert privately pending a separately exact-reviewed
revocation release. A local source hold does **not** invalidate existing live
guidance. Therefore this is automated append-only admission/publication, **not**
automatic invalidation/revalidation of published guidance. Do not claim otherwise.
Exclusions, consumed archive budget and private-source permission remain outside
this receiver and cannot be enlarged by any receipt or capability.

## Proof and activation acceptance

`node scripts/test-cat-advice-publication.cjs` runs fictional actual-owner HTTP,
policy, Blob-adapter, CAS, failure, replay and consumer checks with no network.
External task-folder `Publication staging test.py` emits a fictional Python
packager body; `CAT_PACKAGER_FIXTURE=<path>` composes that exact body through the
TypeScript recurring receiver and the existing actual advice consumer.
No private payload or accepted live artifact is a repository fixture.

Before production activation: independently review exact release/dependency
changes including overlapping CAT work; verify current canonical release and
baseline library; approve the trusted review operator, bounded installed policy,
purpose capability and exact deployment installation mechanism; run one isolated
staging publication with a separate staging store and verify GET and normal
consumer controls. Production-shared preview Blob is NOT staging isolation.
Then obtain separate production approval, perform one controlled exact transition
and all-six normal employee-control request-ID/eligible-count correlations.
Code/fixture/build success is not live acceptance. No production activation,
environment change, source read, deploy or merge is authorized by this document.
