# Launch finite preview operation package — source contract, not activation

## Status and trust

This source adds a supported installation **contract and strict server reader**,
not a public installer, live authority, new credential or automatic activation.
No package has been installed. No runtime setting/session/store/provider was
read or exercised. The trusted installer is Vercel's existing project settings
UI: Environment Variables, Preview, **exact feature branch**, Type Secret
(write-only after save; formerly Sensitive). Actual operator access to that
UI and the required runtime settings has not been established by source work.

`LAUNCH_PREVIEW_OPERATION_PACKAGE` is server-only. Never prefix it NEXT_PUBLIC,
put it in URLs/cookies/campaign records, accept it in an HTTP request, or send
it to an AI provider. Possession of a browser campaign administrator session
does not permit installing server environment settings.

There is no generic `enabled=true` switch or fallback actor/catalog. A missing,
malformed, foreign-runtime, wrong-purpose, not-yet-active or expired package
returns null before operation-specific session/store/provider work.

The envelope's SHA-256 is a canonical artifact identity/corruption check,
**not a signature or independent authorization**. Authority comes from a
separate exact human-approved package installed through the secure
server-configuration boundary. Anybody able to edit deployment source and
settings already controls that trust boundary. The application cannot attest
who performed the console installation.

## Non-self-referential preparation and installation

1. Independently review and later, only with explicit release approval, deploy
   the source containing this reader **without any operation package**.
2. Obtain the actual immutable website/backend Git SHAs and deployment metadata
   from those default-disabled releases. Do not derive approval pins from
   runtime metadata, substitute “current,” or embed an unknowable future SHA.
3. Separately establish the exact recoverable fictional account/campaign,
   authoritative administrator role and original prepared request/message
   digest. No fabricated session or fresh login/store write is authorized by
   this document. Checkout additionally requires verified isolated sandbox
   account/catalog and matching server-side TEST/webhook placement.
4. Choose the exact absolute issued/expires timestamps, at most ten minutes
   apart, and exact single-purpose fields below. Allow for deployment latency;
   a build that misses the window must remain disabled. Never auto-extend it.
5. Call the offline `sealOperationApproval(independentlySuppliedFields)` helper
   to produce the canonical minified envelope. Record its exact bytes, length
   and SHA-256 as an independently reviewed approval artifact. The helper does
   not discover or fill pins, identities, dates, credentials or catalog.
6. Obtain separate explicit approval for that exact artifact, both exact
   branch-scoped console installations/new deployments, bounded fictional
   operation and the complete immediate-disable/cleanup package. Until then
   **HOLD; do not install or execute**.
7. An authorized operator can later place the same exact approved envelope in
   each project's named Preview/exact-branch Secret field, never in chat.
   This changes configuration and requires separately approved deployments.
   The source SHA does not change: the reviewed package independently pins it.
   Do not copy runtime keys into agent-visible forms or transcripts.
8. Verify actual non-production release metadata, all authority-bearing
deployment IDs, aliases, active window and original saved scope before a
separately authorized one-attempt operation. No provider call is part of
package validation or installation.

This is an installation contract; no executable automation, guessed operator,
console authority, live configuration presence or successful action is claimed.
There is no request-body authority endpoint or independent cross-service
authority service.

## Exact closed envelope

Envelope keys: `kind`, `approval`, `digest`. Kind is exactly
`catapult-launch-preview-operation-v1`. Canonical JSON sorts every object's
keys, has no leading/trailing whitespace/BOM/duplicate keys, is at most4096
UTF-8 bytes, and hashes the canonical approval object. Use the exported helper,
not hand-edited digest text. The server rejects mismatched digest/serialization.

Shared approval keys:

- `purpose`: exactly `survey-test-send` or `checkout-test`, never both.
- `actor`: exactly normalized authenticated account `email` and `tenantId`.
- `ref`: exactly stored campaign `tenantId` and `id`. Shared/invited actors
  need not own the campaign partition; existing current-admin checks remain.
- `issuedAt`, `expiresAt`: positive safe integer epoch milliseconds, increasing
  and at most600000 apart; active only while `issuedAt <= now < expiresAt`.
- `websiteRelease`, `backendRelease`: independently approved 40-hex Git SHAs.
- `websiteOrigin`, `backendOrigin`: the two exact existing Launch feature
  branch origins hardcoded in the reader, not arbitrary `.vercel.app` hosts.
- `requestId`: exact saved request, 20 hex for survey, 64 hex for checkout.

Survey adds only `mailKey`, the exact saved 64-hex reviewed message identity.
Recipient remains fixed **info@catapultfr.com**; sender remains the established
website Resend identity, **website@catapultfr.com**, not info@.

Checkout adds only exact sandbox `account`, `setupPrice` and
`remoteTrainingPrice`, with distinct fixed one-time prices. This does not
establish test account ownership, price/tax correctness or matching webhook
authority: the existing runtime still independently checks non-live mode,
catalog, totals, saved session and paid result. No subscription/live commerce,
hosting, PIR or real service entitlement is enabled.

Scalar fields require actual strings, not coerced arrays. Exact object keys,
identity/time/length bounds and no extra capability fields are enforced.
The two runtimes independently compare actual preview environment, exact
feature branch, own source SHA and canonical branch origin. Existing captured
approval comparisons, current-session/role revalidation, atomic original claims
and post-await/pre-wire window checks remain in place.

## Disable / withdrawal — operational HOLD, not solved by env removal

**Expiry is an automatic time bound, not operator revocation.** Removing the
setting and redeploying cannot revoke an already active immutable deployment.
Vercel Authentication is not proof of withdrawal for already authorized viewers
or supported bypass holders. Changing the branch alias also does not remove
the old immutable URL. Neither action can undo a dispatch already in flight.

The reader binds source/branch/origin, **not one unique deployment generation**.
Multiple redeployments of the same approved commit may inherit the package.
An eventual immediate-disable package must therefore conservatively enumerate
and account for **all Preview deployments of each approved source SHA on the
exact project/branch**, not merely the most recent pair or alias target.
No one-generation property is claimed. Do not create more deployments while
authority is installed. Any unexpected redeployment/generation means **STOP
before further operations** and revise the complete inventory/withdrawal plan.

Supported provider documentation exposes exact deployment deletion at
`DELETE /v13/deployments/{id}?teamId=...`; no arbitrary URL override is needed.
This source work neither calls it nor authorizes deletion. Before actual
activation, independently review a bounded exact-ID inventory/deletion plan,
permissions, protected-deployment constraints, safe default-disabled alias
targets, handling for newly discovered same-source deployments, confirmation
of each deletion/alias binding and unknown/in-flight operation reconciliation.
Removing configuration must be separately accounted for so it cannot propagate
to later redeployments. If complete disable/cleanup cannot be proved, **STOP:
no operational activation**, even though the reader's source tests pass.

After expiry/removal/null authority, route errors do not claim NOT SENT or
“no payment” about earlier attempts. They advise checking/reconciling the
original saved request without reading the store just to construct the denial.
Consumed/ambiguous claims remain consumed; there is no automatic retry/reset.

## Remaining operational prerequisites

- Supported existing session/recovery and fictional account/campaign/request
  role and original persisted history, separately authorized for runtime reads.
- Exact independently approved envelope, paired secure configuration placement,
  resulting deployments and complete immediate-disable/alias safety package.
- Survey: established website Resend runtime placement and explicit one-inquiry
  authorization/window. Provider acceptance is not delivery or work approval.
- Checkout: isolated TEST account and catalog, sandbox-specific direct REST key
  and separate webhook signing secret securely placed server-side. Stripe MCP
  OAuth authorization is not installation/export of these runtime credentials.

Use only the verified named secure provider UI if a person must act; never ask
for keys/passwords in chat or create a key through an agent-visible response.
Actual provider account permissions/capabilities remain unverified here.
No paid resource, credential provisioning, send, payment, shared SQL, hosting
diagnostic, publishing or source deployment is authorized by this contract.
