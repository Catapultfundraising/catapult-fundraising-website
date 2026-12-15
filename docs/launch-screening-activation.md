# Whole-file screening activation package

## Status

Source installed by this lane is **default off**. No package, secret, Routine,
provider operation or deployment has been installed by the lane. PRs 214 and 121
remain unmerged. Do not use this document as permission to execute.

The existing durable batch, allowance and CAS owners are reused. The added
website execution owner and dedicated runner advance one saved request at a
time. Opening the panel, loading a plan, preparing it, pausing and approving
an exact excess quantity do not call DonorSearch.

The provider key lives only in the website server environment. The backend
continues to make zero DonorSearch calls. The backend release pin is checked
before the screening command reaches its database owner. No rollout, paid
entitlement or billing fence is changed.

## Installed source

- `lib/campaign-platform/screening-runtime.server.ts`: strict server-only
  approval reader, paired release pins, exact actor/campaign/batch/request-set
  scope, independent search/read gates and post-validation wire-edge check.
- `lib/campaign-platform/screening-runner.server.ts` and
  `/api/campaign-platform/screening-runner`: dedicated bearer-only POST,
  no request scope or body, one tick, no automatic recovery or retry.
- `scripts/run-screening-tick.mjs`: fixed Preview endpoint carrier with no
  redirect, retry or response-body logging.
- `scripts/prepare-screening-activation.cjs`: offline canonical artifact
  authoring, no configuration installation or network access.
- Ordinary session route uses the activation only for the exact approved
  principal/campaign. Other campaigns retain provider-free plan operations.

## Required review before any operator setup

Release owner must record all of these, without repeating settled subscription
decisions or provisioning another account/database:

1. Exact integrated website/backend commits and Preview deployments.
2. Actual-engine screening receipt, independent diff review and current
   entitlement readiness. Local SQL 2022 is not Azure runtime acceptance.
3. Authorized fictional sign-in, saved campaign and full saved batch inventory.
   Do not use the 30-row visible window as the inventory.
4. DonorSearch storage/redistribution entitlement, actual vendor search and
   stored-read tariffs, and the exact operation/cost permission. Customer
   overage of $0.40 is not the vendor tariff.
5. A securely provisionable provider key and an independent runner credential.
   Neither value may be put into chat, an approval draft, source, logs or this
   document. Verify key revocation will not disrupt another service before use.
6. Complete authority-bearing deployment-generation inventory and a tested
   withdrawal route. Environment snapshot removal or alias movement does not
   revoke older immutable URLs. A canonical package is an installed authority
   artifact, not a cryptographic signature.

**Initial provider acceptance must stay within the separately approved
one-search, at most two stored reads, $1 ceiling.** The new ordinary runtime
does not replace the existing `CappedScreeningCoordinator` durable dollar/read
ledger. Its null scope source gate is unchanged. Do not enable a whole-file
package to bypass the bounded test. A full batch requires its own exact
quantity, vendor-cost and execution approval after that acceptance.

The ordinary runtime's search count is bounded by the complete immutable
request set and the engine's no-repeat durable claims. It does not implement a
new durable stored-read dollar ledger. Leave `allowRead:false` for unattended
whole-file work. Recovery is an explicitly approved, original-ID-only
operator task through the reviewed bounded recovery owner; ticks never read
automatically. Missing or uncertain profiles remain reserved, not resubmitted.

## Artifact format and authoring

Release owner prepares a private local JSON file with exactly `approval` and
`requestIds`. `approval` contains the fields below except `requestCount` and
`requestSetDigest`. `requestIds` contains every non-null immutable request ID
from the full saved batch. The helper rejects missing/duplicate IDs and adds
the inventory digest and count. It does not infer actor, dates or releases.

```text
node scripts/prepare-screening-activation.cjs /private/reviewed-screening-input.json \
  > /private/reviewed-screening-runtime-package.json
```

Exact resulting schema:

```json
{
  "kind": "launch-screening-runtime-v1",
  "actor": { "email": "<approved signed-in account>", "tenantId": "<saved actor tenant>" },
  "ref": { "tenantId": "<saved owner tenant>", "id": "<saved campaign id>" },
  "websiteRelease": "<integrated 40-character website SHA>",
  "backendRelease": "<integrated 40-character backend SHA>",
  "websiteOrigin": "https://catapult-fundraising-website-git-campai-5c33c6-wwwcatapultfrcom.vercel.app",
  "backendOrigin": "https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app",
  "issuedAt": "<approved epoch milliseconds as a JSON number>",
  "expiresAt": "<later epoch milliseconds as a JSON number, at most one hour>",
  "batchId": "<saved 20-character batch ID>",
  "requestCount": "<complete request count as a JSON number>",
  "requestSetDigest": "<helper-generated SHA-256>",
  "allowSearch": true,
  "allowRead": false
}
```

The displayed schema is intentionally not runnable. The helper outputs sorted,
compact canonical JSON. Copy those exact bytes without the trailing newline.
All strings, counts, IDs and timestamps are type checked. No coercion, extra
fields, caller endpoints or production deployments are accepted.

No artifact can contain its own future source commit. First integrate and
review the final commits. Then create the separately reviewed artifact binding
those commits, and install it without a source change.

## Operator UI sequence

The orchestrator guides Anthony with **only the next numbered step**, waits for
confirmation, then supplies the next. Do not present this entire checklist as
simultaneous instructions. All key placement and activation need fresh
approval; this lane did none of them.

1. Release owner integrates the paired patches, reviews them and publishes only
   to the existing Preview branches. Never merge to main.
2. Anthony opens the verified Launch Preview application route and signs in
   using the existing recoverable fictional account. Release owner confirms
   the current account and exact campaign, not a historical session.
3. In **DonorSearch screening**, click **Load whole-file plan & allowance**.
   If needed, click **Prepare / refresh whole saved file (no provider call)**.
   Keep it paused. Release owner privately captures the complete saved batch
   and creates the exact artifact after the required reviews above.
4. For a full batch beyond the included allowance, Anthony reviews the current
   quantity and total, selects the exact consent checkbox and clicks
   **Save administrator quantity approval**. This saves quantity consent only,
   not a card charge or provider order.
5. In the Vercel website job, open **Settings > Environment Variables**.
   Release owner verifies Preview-only scope with branch
   `campaign-platform-slice`. Do not select Production or Development.
6. Through the approved secure placement route, Anthony installs
   `LAUNCH_DS_PREVIEW_API_KEY` for that scope. Do not ask him to paste it into
   chat. Do not read back or print its value.
7. Through the same approved secure placement route, install an independent
   random credential of 32 to 256 characters as
   `LAUNCH_SCREENING_RUNNER_SECRET`. Do not reuse `CRON_SECRET` or the provider
   key. Existing unrelated scheduled routes must remain untouched.
8. Install the separately reviewed canonical JSON as
   `LAUNCH_SCREENING_RUNTIME_PACKAGE` in the same Preview branch scope.
   Release owner verifies `ENGAGE_CAMPAIGN_URL` is exactly
   `https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app/api/campaign-platform`,
   `CP_STORE` is not `memory`, and the existing `PORTAL_WRITE_SECRET` remains
   configured. No SQL maintenance secret is needed on a publishing worker.
9. Redeploy the exact reviewed website commit. Release owner checks the
   deployment's source SHA, Preview branch and saved package pins. An env
   update alone does not update an already-built deployment.
10. Install an approved **bounded Routine**, not a Vercel production cron.
    Its only action is to run the reviewed `scripts/run-screening-tick.mjs`
    with the dedicated runner credential injected through secure storage.
    Record exact start/end, interval, maximum scheduled invocations, package
    expiry and owner. No automatic HTTP retries, redirects or recovery.
    The Routine must stop at its approved end even after success.
11. Anthony reloads the saved plan. The exact approved account sees
    **Resume approved runtime** enabled. Clicking it binds the resumed actor.
    The separate Routine advances one request per tick. A wrong account,
    campaign, release, refreshed batch or request inventory cannot dispatch.
12. Anthony clicks **Load whole-file plan & allowance** to check persisted
    progress. An estimate still needs explicit staff identity/evidence review.
    A no-match consumes one place. Uncertain results keep the original
    reservation and pause; never repeat the search.
13. To stop future work, click **Pause before next submission**, disable the
    Routine and verify saved state. A dispatched request may still finish.
    Immediate withdrawal additionally uses the approved credential revocation
    and complete deployment-generation protection/removal plan. Remove the
    package for future builds, but do not claim that alone revokes old URLs.

## Runtime and efficiency limits

- Provider timeout 45 seconds, durable lease 120 seconds, route bound 60 seconds.
  A platform timeout can prevent receipt persistence after provider acceptance.
  Let the lease expire, reconcile the original ID, never repeat the search.
- One tick is one search at most. It uses authoritative backend checks, not a
  browser loop or detached serverless work. Duplicate ticks are safe through
  durable CAS/claims; losing ticks do not pause the winner.
- At a two-minute interval, 2,000 searches need at least 66.7 hours. This
  one-hour Preview package intentionally does not authorize an entire multi-day
  release. Production scheduling, throughput and longer-running authority need
  separate final-release review, not a claim that this Preview is live.
- No unattended recovery, automatic billing, live entitlement installation,
  real DonorSearch response certification or Azure screening transaction
  acceptance is established by offline tests.
- No exported pages changed. Existing required
  `Powered by Catapult Launch · catapultfr.com` attribution is untouched.
