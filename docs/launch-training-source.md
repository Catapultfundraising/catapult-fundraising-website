# Separate training purchase: source and operator handoff

Default-off TEST source only. No configuration, deployment, SQL connection, payment, email or calendar action is approved by this document.

## Scope

Remote training is a separate one-time $1,299 purchase for Making the Ask and What to Say When. It never charges another $4,999 setup fee or grants subscription, screening, PIR or hosting access.

In-person training is $3,000 for a half day plus travel. It remains **QUOTE REQUIRED / NOT CHARGED** until exact travel collection is accepted. There is no in-person create command or browser price override.

A verified TEST purchase produces a ready-for-operator-review handoff marked **NOT SCHEDULED OR DELIVERED**. No mail/calendar/scheduling owner is called. Ambiguous creation retains its original claim for separately approved operator reconciliation, not another checkout.

## Dedicated physical owner

History identity: `{tenantId:campaign.tenantId,id:"cp-services-training-"+SHA256(campaign.id).slice(0,43)}`.

Global identity: `{tenantId:"cp-training-registry",id:"cp-services-training-bindings-v1"}`.

Both IDs are masked by the existing reserved `cp-services-` namespace and rejected by ordinary campaign validation. They do not collide with normal service-sidecar IDs or subscription bindings.

`training-store.server.ts` reuses the injected no-DDL SQL connection and read-only access adapter. Its fixed transaction locks/checks current actor, administrator ACL, exact campaign body, training history and global index. It inserts/updates only the two reserved training identities. No generic services commit, ACL/body/setup/subscription/screening write occurs. The DB clock is checked immediately before COMMIT; expiry throws and rolls back. `campaignPlatform.ts` is unchanged.

Receipts append. The global index anchors exact history and uniquely binds TEST account/session/payment/charge/successful-event to the campaign purchase. Missing/corrupt history or bindings deny rather than reset. Refund/dispute evidence found by reconciliation holds the handoff permanently in this bounded source; a later paid observation cannot erase it. Automated refund/dispute-event intake is not installed.

## Operator setup, only after separate approval

Guide Anthony one UI step at a time, waiting for confirmation. Do not paste secrets into chat.

1. Confirm the already identified Catapult Fundraising Sandbox belongs to the Stripe business account used for Prospect Intelligence. No new account or PI live credential reuse. The unresolved restricted current-account permission and saved denied balance remain blockers. No new probe is approved here.
2. Reuse the TEST remote-training one-time USD price: `129900` cents, per-unit, quantity one, no recurring/custom amount/transforms. Do not use a PI pack or live payment link.
3. Backend Preview branch only: restricted key setting remains `LAUNCH_STRIPE_TEST_SECRET_KEY`. This new owner accepts `rk_test_`, not live or unrestricted formats. Required requests: current account, balance, price, Checkout session and line-items read; Checkout create; PaymentIntent and charge read. Exact `GET /v1/account` capability must be resolved without broad grants or dropping account verification.
4. Add a distinct TEST webhook destination at the approved backend origin plus `/api/campaign-platform/training-webhook`. Event: only `checkout.session.completed`. API version: `2024-06-20`. Secure backend-only Sensitive setting: `LAUNCH_STRIPE_TRAINING_TEST_WEBHOOK_SECRET`. Never reuse setup/subscription signing secrets. Preview reachability remains unverified.
5. In normal Training purchase controls, load history first, then prepare the local review reference. Preparation sends nothing. Reuse an existing purchase rather than creating another.
6. Independently supply all inputs below and seal with `sealTrainingApproval()` in `training-policy.server.ts`. Digest is byte identity, not a signature; secure approved placement is the trust boundary. No runtime-derived eventual SHA, request approval or manual digest editing.
7. Place approved bytes as `LAUNCH_PREVIEW_TRAINING_PACKAGE` on **both** exact Preview branches only. Keys and signing secrets stay backend-only. Parent separately approves the exact-source deployment, bounded test-card operation and all-generation withdrawal.
8. After that permission, normal TEST checkout must show one $1,299 training line and no setup fee. Verify payment, retain the previous setup receipt unchanged, and inspect the operator handoff. Never use a real card.

Closed approval shape, no extras:

```text
purpose: "training-test"
actor: {email,tenantId}
ref: {tenantId,id}
requestId: exact locally prepared 64-hex reference
issuedAt,expiresAt: positive ordered epoch milliseconds, at most 600000 apart
websiteRelease,backendRelease: exact independently reviewed commit pair
websiteOrigin: https://catapult-fundraising-website-git-campai-5c33c6-wwwcatapultfrcom.vercel.app
backendOrigin: https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app
account: exact TEST acct_ ID
price: exact one-time 129900-cent price_ ID
offer: "remote"
target: {configuredServer,observedServer,database,principal}
commands: approved subset of ["history","create","status","reconcile"]
events: [] or ["checkout.session.completed"]
```

Branches: `campaign-platform-slice` and `feat/campaign-platform-store`. Environment: Preview. Email/tenant IDs lowercase. Target is independently supplied nonsecret identity, not permission to connect. The no-DDL factory verifies configured/observed target and existing objects/rights, without bootstrap or transparent retry.

Dedicated backend command endpoint: `/api/campaign-platform/training`, bearer authenticated. Middleware hands only the two exact destinations to their own guards. Website transport uses current signed-in session, same-origin JSON and finite pre/post-await scope checks. Webhooks require the exact approved administrator to remain current, not a former owner identity.

## Staff handoff and remaining gates

Current administrator can load the purchase reference, amount, paid TEST state and two remote topics. Operator must reconcile that receipt and coordinate training manually through existing staff processes after separate authorization. This source sends no teammate request.

Travel collection remains a business choice: an exact accepted travel-inclusive quote before checkout, or separately approved $3,000 fixed-fee collection with travel invoiced later. Recommendation: accepted exact quote before travel-inclusive checkout. No zero travel amount is assumed.

No real SQL engine/Azure/shared DB, Stripe request, permission/catalog test, browser sign-in, card submission, webhook delivery, secret placement, deployment or withdrawal occurred. Fixed SQL and modeled CAS/concurrency proof are not engine acceptance. Finite authority is not an always-on fulfillment service. Older authority-bearing generations need separate verified withdrawal.

Powered by Catapult Launch · catapultfr.com
