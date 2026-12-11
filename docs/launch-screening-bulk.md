# Whole-file screening — durable preview code, provider/runtime off

This extends the existing per-person screening owner; it does not activate a
provider, scheduler, billing, new paid service, secret or database/schema change.

## Authoritative state

Paired `screening-model.ts` and `screening-bulk.ts` keep the current file plan,
exact administrator quantity consent and per-request allocation in the existing
anchored `cp-screen-*` sidecar. Existing ACL + exact campaign body + registry CAS
commits remain atomic. A missing/corrupt registry fails closed. Ordinary campaign
saves cannot write this sidecar. It never enters campaign/CAT/public payloads.

The additive optional fields preserve existing version1 registries. Existing
submitted history is conservatively counted as reserved; returned results count
as vendor accepted. Missing or ambiguous results remain reserved pending review,
not zero-cost permission to resend. A legacy registry with multiple submitted
requests for the same stable identity fails closed for operator review rather
than silently deleting or undercounting history.

`bulkPrepare` snapshots every saved person, including explicit held reasons for
excluded, missing-identity and previously submitted/changed-input people. It
deduplicates immutable prepared requests. There is one replaceable current plan,
not a second screening ledger. Refreshing a paused plan preserves all request,
allocation and provider-ID history but invalidates its old unspent consent.

## Allowance and consent

One first vendor-accepted search, including no-match, consumes one full-campaign
place. There are2,000included places; excess is$0.40per prospect. Customer billing
is not activated. A durable claim reserves the stable person's place before the
external await. Ambiguous outcomes retain it. Stored reads never add a place.

`submittedAt` and per-request allocations are the sole quantity owner. Counts
are derived, not mutable browser counters. A second request for the same CPTID
or record key cannot claim, even with changed input. Intentional re-screening
still needs its separate policy.

An exact quote binds the plan, immutable request/input IDs, existing reservations,
current campaign body, included allowance and integer-cent price. Only an
administrator may confirm its exact quantity/total, while paused. Changed
quantity/source/body before confirmation conflicts. Excess claims may consume
only the approved request IDs and number of places; approval provenance is copied
onto each allocation. It is revalidated against current administrator access at
claim and immediately before wire. Concurrent claims share the same CAS and
cannot double-reserve. No card data, charge, invoice or mutable credit balance
is created. A changed/partly progressed paused plan requires renewed exact
remaining-quantity approval before resume.

## Execution and recovery

The injected `ScreeningCoordinator.tick` advances at most one queued unit using
the existing claim→validate→submit→finish owner. A fresh coordinator resumes
from durable state after browser disconnect/process restart. It never relies
on browser timers, the dormant queue helper or a detached serverless promise.

Explicit resume binds the executing principal. Another staff member cannot
silently impersonate that runner; an authorized member can explicitly resume
to take over. Revocation/downgrade blocks future ticks. Pause prevents the next
submission and pre-wire validation, but cannot cancel an already-dispatched
provider operation. Existing completion rechecks ACL/source before persisting.
Uncertain outcomes pause the plan. Expired claims are recovery-only; there is
no automatic stored-read loop or resend. Explicit original-ID recovery is
separately gated and never becomes a new search.

No-match is an explicit accepted submission outcome, not a missing stored GET.
The injectable provider contract returns null for an accepted submission
no-match; readStored null means missing/uncertain and remains reserved. The
existing documented transport has not been live-certified for every vendor
no-match response shape; unknown responses remain ambiguous, never fabricated
as accepted.

## Preview controls and hard stops

The session-authenticated, same-origin public route exposes provider-free
bulkList/bulkPrepare/bulkPause/bulkConsent. These allow real saved plan/progress
and allowance review. Viewer/outsider access is denied. It does not expose
bulkNext, claim, validate or finish. Existing per-person workflow facade remains
off; bulkResume is also503while runtime/provider is off. Opening the panel does
not start work. Full counts include every saved person; the visible list is
explicitly limited to30rows. No automatic execution is claimed by the UI.

The registry technical bounds remain5,000manifests/6MB and120-second leases,
not commercial entitlements. A file beyond the safe bound fails without partial
preparation. This is not an archival/deletion service.

## Recommended held scheduler/provisioning owner

Use the website's existing protected scheduled-route pattern (see
`app/api/dashboard-ready-refresh/route.ts` and `vercel.json`), but install a
dedicated screening-only endpoint/credential and exact campaign/actor/input
allowlist, never the dashboard task or a general browser/session endpoint.
For preview, recommend an explicitly approved **Viktor script scheduled task**
invoking that fixed preview endpoint every2minutes: Vercel's native crons are
production-deployment oriented and must not be represented as running this
unmerged preview. Existing workspace scheduled-task infrastructure is available;
no new paid hosting/service is proposed.

The eventual route must authenticate a separate narrowly scoped deployment
secret via the protected provisioning mechanism, resolve only the fixed resumed
actor/ref server-side, and call one bounded tick. It must retain independent
workflow/search/read gates plus the approved one-person operation/cost cap, no
automatic HTTP retry, no general tenant/actor input, no redirect, and safe enum
diagnostics. A duplicate scheduler invocation is safe through durable claims;
uncertain/failed ticks pause and alert instead of auto-recovering. Retain the
existing45-second provider timeout,120-second lease and60-second route bound.

At one person per2-minute tick,2,000people take at least~66.7hours, excluding
holds/review. The actual cost is vendor tariff (not yet verified) plus scheduled
task/HTTP/server execution usage; customer$0.40is not a vendor price. Before
activation parent must approve secure scoped provisioning, actual SQL
transaction acceptance, provider entitlement/rates, authorized identity/storage,
exact schedule and the≤1search+2storedreads/$1test cap. General execution of
a2,000-person batch is not authorized by that capped test.

No scheduler route, scheduled task, environment/credential, provider binding,
production release or actual network screening operation is installed here.
