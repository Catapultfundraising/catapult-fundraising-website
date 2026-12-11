# Catapult Launch: Stripe sandbox setup

**Preparation only. Nothing in this packet authorizes a payment, credential placement, deployment or account change.** The release owner should give Anthony one numbered UI step, wait for confirmation, then give the next. Do not paste keys or webhook signing secrets into chat.

## What is ready, and what is not

The existing source supports guided setup, monthly standard/hosted subscriptions, explicit twelve-month prepaid purchases, cancellation, reconciliation, historical payment events and operation-specific TEST access. This lane fixes prepaid Checkout creating a guest without a Customer. It does not activate those owners.

**Training is not purchasable through the installed authority.** Both setup packages and command gates require `remoteTraining:false`, the normal UI has no training checkbox, and runtime confirmation rejects a retained training row. The older adapter's optional training line is not a complete training purchase path. Remote and in-person training remain an explicit source gap. Do not weaken these guards during setup.

The source is not yet an always-running billing service. Approval and rollout packages last at most ten real-wall-clock minutes and bind one exact campaign/enrollment/offer. Events after expiry are refused. A short sandbox session cannot prove a real month or year has passed. Do not invent replacement campaigns, reset receipts, rewrite dates or silently convert prepaid to recurring.

## Reuse the PI account, not PI's live payment links

Read-only source inspected:

- Space folder: `/work/viktor-spaces/prospect-intelligence-9151cb31529d`.
- `src/portal/format.ts`: public `buy.stripe.com` links for single, ten and twenty-profile packs and additional-profile rates.
- `convex/portal.ts`: `applyPayment` is an internal mutation, session-deduped credit issuance with separate email scheduling.
- `convex/appHttp.ts`: public-page counter only, no current Stripe webhook route.
- The Stripe webhook example in `README.md` is an example, not an installed route.

No Stripe secret configuration name or authoritative Stripe account ID was established from these owners. No environment values were read. This source does not prove how the external PI links are fulfilled. The human account confirmation below is necessary. Do not use a PI credit pack, live payment link, existing PI endpoint or cross-product credit balance for Launch.

## Anthony's steps, delivered one at a time

1. Open the Stripe Dashboard using the account you use for Prospect Intelligence. Stop there and confirm that it is the same business account.
2. In **Payment links**, find the existing Prospect Intelligence single-profile link. Check that its link matches the `single` link in PI's `src/portal/format.ts`. Do not buy anything, edit it or expose account credentials. Confirm the business account selection. A link's presence, not a similar business name, is the cross-check.
3. Switch that same account into its **test environment**. Use its existing Sandbox if one is already established for this business; otherwise the release owner must first confirm whether to use legacy Test mode or a separately created Sandbox. Do not create another business account or move PI's live links. Confirm the persistent test/sandbox indicator before proceeding.
4. Open **Settings → Business details** (or the account selector's account details) and privately record the test environment's `acct_…` account identifier for the release owner. This identifier is not a secret, but no key should be copied. If a distinct Sandbox is used, record that environment's identity, not an assumed live parent identity.
5. Open **Product catalog → Add product**. Create only the first row in the catalog table below, then confirm its name, test indicator and amount. The release owner then guides the remaining rows individually. Keep all prices in US dollars, fixed per-unit pricing, quantity one, with no taxes, coupons, metered usage or quantity transforms. Copy only each `price_…` ID into the private operator worksheet.
6. Open **Developers/Workbench → API keys → Create secret key** (older UI: **Create restricted key**). Choose restricted/custom permissions, not full access, and name it `Catapult Launch Preview TEST`. Keep all unlisted permissions at None. Use the permission matrix below. Stop if the UI cannot grant the exact current-account capability; do not choose all permissions, Connect or an unrestricted key as a substitute.
7. After the release owner has explicitly approved secure placement, open Vercel's **catapult-calling → Settings → Environment Variables**, select **Preview**, scope to branch `feat/campaign-platform-store`, and place the test restricted key as **Sensitive** under `LAUNCH_STRIPE_TEST_SECRET_KEY`. Do not show or send its value. Do not place it in the website, a `NEXT_PUBLIC_` setting, production or all branches. Save only after the exact approval. Do not redeploy yet.
8. Open **Stripe → Workbench/Developers → Webhooks → Add destination**. Choose **your account**, not connected accounts. Register the setup destination in the endpoint table below with its one event. Choose API version `2024-06-20` if offered. Record only the endpoint ID and version. If Stripe cannot offer the documented subscription-compatible version, stop for a reviewed compatibility decision.
9. Open that destination's signing-secret control. After secure placement approval, place its secret directly into the same backend Preview branch settings as `LAUNCH_STRIPE_TEST_WEBHOOK_SECRET`, marked Sensitive. Do not display it in chat or reuse PI's signing secret.
10. Add the distinct subscription destination from the table below, with the listed events and API version `2024-06-20`. Do not select **All events**.
11. Place its signing secret directly into `LAUNCH_STRIPE_SUBSCRIPTION_TEST_WEBHOOK_SECRET`, backend Preview branch only, marked Sensitive. Never reuse the setup secret.
12. Stop. The release owner must complete the installation/reconciliation gates below before any redeploy or **Create checkout** click. Merely registering endpoints or placing keys does not enable the source.

The current UI labels can vary between Stripe's legacy API-key screen and newer permission-search screen. Use the exact resource/endpoint permission search below. If the screen differs, report the screen name without showing secret values, rather than experimenting with wider grants.

## Exact TEST catalog

Suggested distinct product names are administrative labels, not hard-coded runtime policy. Stripe generates the actual IDs.

| Product / offer | Price in dollars | Stripe price shape | Approval field |
| --- | ---: | --- | --- |
| Catapult Launch Guided Setup | $4,999.00 | One-time, 499900 cents | setup `setupPrice` |
| Catapult Launch Remote Training | $1,299.00 | One-time, 129900 cents | setup `remoteTrainingPrice`, required distinct catalog ID but **not purchasable** by current authority |
| Catapult Launch Standard Monthly | $1,299.00 | Recurring monthly, interval_count 1, licensed, 129900 cents | subscription `prices.standardMonthly` |
| Catapult Launch Hosted Monthly | $1,499.00 | Recurring monthly, interval_count 1, licensed, 149900 cents | subscription `prices.hostedMonthly` |
| Catapult Launch Standard 12 Months Prepaid | $12,470.40 | **One-time**, 1247040 cents | subscription `prices.standardPrepaid12` |
| Catapult Launch Hosted 12 Months Prepaid | $14,390.40 | **One-time**, 1439040 cents | subscription `prices.hostedPrepaid12` |

Training is two remote sessions: Making the Ask and What to Say When. In-person training is a half day at $3,000 plus travel. Do not create a checkout price including invented travel, tax, capacity or participant limits. Its purchase path is not implemented. Subscription-only twenty-percent prepaid discount is already reflected in the two one-time prepaid amounts; do not add a Stripe coupon or annual recurring price.

Guided setup applies to each new campaign. Renewal must retain its original setup receipt and must not charge setup again. Monthly is month-to-month. Cancellation takes effect at paid-period end. Prepaid has no unused-time refunds, no automatic annual renewal and no automatic conversion to monthly. Downloads remain available for thirty days after paid service ends.

## Restricted key: minimum source-owned HTTP permissions

Official references inspected: `https://docs.stripe.com/keys/restricted-api-keys`, `https://docs.stripe.com/keys/permissions-reference`.

| Exact source request | Permission to search for | Access |
| --- | --- | --- |
| `GET /v1/account` | **Unverified**: current-account endpoint absent from the inspected official permission reference | Blocker: verify exact supported capability before activation |
| `GET /v1/balance` | `balance_read` | Read |
| `GET /v1/prices/{id}` | `plan_read` | Read |
| `POST /v1/checkout/sessions` | `checkout_session_write` | Write |
| `GET /v1/checkout/sessions/{id}` and `/line_items` | `checkout_session_read` | Read |
| `GET /v1/subscriptions/{id}` | `subscription_read` | Read |
| `POST /v1/subscriptions/{id}` with `cancel_at_period_end=true` | `subscription_write` | Write |
| `GET /v1/invoices/{id}` and `/lines` | `invoice_read` | Read |
| `GET /v1/payment_intents/{id}` | `payment_intent_read` | Read; exact GET route omitted from inspected reference, resource family documented |
| `GET /v1/charges/{id}` | `charge_read` | Read |
| `GET /v1/refunds/{id}` | `charge_read` | Read, not refund-write |
| `GET /v1/disputes/{id}` | `dispute_read` | Read |

Where Write includes Read in the UI, do not add a second wider resource grant. Runtime creates no catalog, endpoint, payout, refund, dispute, credit, Connect account, customer email or direct PaymentIntent. Leave those write permissions at None. Checkout itself creates the test Customer and payment objects; whether Stripe imposes an additional dependent permission must be confirmed through the separately authorized bounded capability test, not assumed or broadly granted.

**The `/v1/account` capability remains a hard gate.** `/v1/accounts/{id}` and `connected_account_read` are different Connect endpoints, not evidence for the installed current-account call. Accepting `rk_test_` syntax is not permission proof. Do not remove the current-account verification or replace it with balance mode alone. If least-privilege access cannot support it, the release owner needs a supported account-binding design review before testing.

## Webhook destinations

Backend origin:
`https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app`

| Destination | Exact URL | Backend-only setting |
| --- | --- | --- |
| Setup | `https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app/api/campaign-platform/checkout-webhook` | `LAUNCH_STRIPE_TEST_WEBHOOK_SECRET` |
| Subscription | `https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app/api/campaign-platform/subscription-webhook` | `LAUNCH_STRIPE_SUBSCRIPTION_TEST_WEBHOOK_SECRET` |

Setup event: `checkout.session.completed`.

Subscription events, exactly:

```text
checkout.session.completed
checkout.session.expired
invoice.paid
invoice.payment_failed
customer.subscription.created
customer.subscription.updated
customer.subscription.deleted
charge.refunded
refund.updated
charge.dispute.created
charge.dispute.updated
charge.dispute.closed
```

Register only those event types; each independently approved finite package can authorize a smaller subset. Do not use Stripe's synthetic **Send test event** as payment or entitlement proof. Foreign/unbound objects must not gain access. Confirm that Vercel Preview protection permits Stripe's unauthenticated signed POSTs to these two routes without exposing the rest of the preview. The payment destinations do not use the normal bearer. Do not put a protection-bypass secret in the URL or broadly remove protection. Unverified reachability is a stop.

The subscription REST adapter pins `Stripe-Version: 2024-06-20`. The older setup adapter does not send a version header; its account-default compatibility remains unverified. It validates the restricted subset of Checkout response fields and requires payment status, exact amounts, prices and line items before receipt creation.

## Release owner's installation worksheet, not Anthony's first UI task

Complete these prerequisites before requesting execution authority:

1. Parent reviews/applies the source patch to the paired test branches only. Never merge main. Record the final independently reviewed website/backend commit pair and READY immutable deployments; these will differ from this lane's base after integration.
2. Establish supported normal sign-in and the exact existing fictional actor `{email,tenantId}` and campaign `{tenantId,id}`. Do not mint a session or reset the campaign. Reconcile its existing setup/subscription/index rows first. Obtain new-owner actual isolated SQL acceptance separately; in-memory/SQL-text proof is not engine acceptance.
3. Resolve the exact restricted-key account capability and Stripe API compatibility gates above. Record account, mode, catalog IDs/amounts, permission codes and HTTP status only, never a key or full response. No such provider test is authorized or executed by this packet.
4. Establish endpoint reachability, secure placement and all-generation withdrawal/fallback before issuing any ten-minute authority. Removing an environment variable and moving an alias do not revoke older immutable deployments. Keep a complete inventory of reachable store-capable older releases. Webhook destinations can be disabled and the dedicated key revoked by the approved operator, but neither alone revokes application/store authority.
5. Use the normal setup **Prepare setup review reference** button. It sends nothing. Read that exact 64-hex reference, not a newly invented one. If setup is already confirmed, reuse it, never create another. Prepare a setup package only if required.
6. Independently author the exact package inputs below; seal them with the repository's existing offline sealers, review the resulting canonical bytes, then obtain explicit installation and bounded card-test permission. No automatic runtime-derived SHA or caller-controlled installer is allowed.
7. Secure operator places approved package bytes into the exact Vercel Preview branch settings. Install subscription package on **both** branches; rollout on backend only; setup package on both only when needed. Keys/secrets remain backend-only. Parent coordinates separately approved deployment of that exact reviewed source. Do not publish secrets or package values into logs, screenshots, PRs or test workers.
8. Reconcile original claims after any ambiguous result. Withdraw and verify the entire authority-bearing generation set at the end of the finite session. Preserve setup, claims, history and global bindings. No ledger clearing or silent retries.

### Exact package shape

Use the exported offline functions, not hand-written digests:

- `sealOperationApproval()` in `operation-approval-package.server.ts`.
- `sealSubscriptionApproval()` in `subscription-approval-package.server.ts`.
- `sealSubscriptionRollout()` in backend `subscription-rollout-package.server.ts`.

Common independent inputs: `actor:{email,tenantId}`, `ref:{tenantId,id}`, `requestId`, `issuedAt`, `expiresAt` in epoch milliseconds, exact reviewed `websiteRelease` and `backendRelease`, fixed `websiteOrigin` and `backendOrigin`. Lowercase actor email and tenant IDs; no extra keys. Maximum positive ordered window: 600000 milliseconds. Do not issue a window before the operator is ready.

Fixed website origin:
`https://catapult-fundraising-website-git-campai-5c33c6-wwwcatapultfrcom.vercel.app`

Fixed backend origin is the origin in the webhook table. Branches must be exactly `campaign-platform-slice` and `feat/campaign-platform-store`, in Preview.

Setup package additional fields:

```text
purpose: "checkout-test"
account: exact test acct_ ID
setupPrice: exact 499900-cent one-time price_ ID
remoteTrainingPrice: distinct exact 129900-cent one-time price_ ID
commands: subset of ["history","create","status","confirm"] approved for this request
remoteTraining: false
```

Install as `LAUNCH_PREVIEW_OPERATION_PACKAGE`. It cannot activate subscriptions or training.

Subscription package additional fields:

```text
purpose: "subscription-test"
account: exact test acct_ ID
prices: {standardMonthly,hostedMonthly,standardPrepaid12,hostedPrepaid12}
selection: {plan:"standard"|"hosted",cadence:"monthly"|"prepaid12"}
monthlyActivation: "settled-provider-invoice" or null
prepaidInterval: {start,end} or null
commands: approved subset of ["history","create","status","reconcile","cancel"]
events: approved subset of the exact subscription event list above
```

Install as `LAUNCH_PREVIEW_SUBSCRIPTION_PACKAGE` on both branches. For monthly creation explicitly approve `monthlyActivation:"settled-provider-invoice"`. For prepaid creation explicitly approve `prepaidInterval` with an exact twelve-calendar-month UTC interval validated by `validPrepaidInterval()`. Neither is implicit commercial authority. Retained rows must exactly match account, selected price, plan, cadence and activation interval/rule. Renewal requires a newly reviewed exact reference after the original enrollment is genuinely closed; unresolved monthly claims or still-active coverage cannot be sidestepped.

Rollout shape:

```text
{websiteRelease,backendRelease,websiteOrigin,backendOrigin,issuedAt,expiresAt,
 scopes:[{ref:{tenantId,id},billing:"required"}]}
```

Install as `LAUNCH_PREVIEW_SUBSCRIPTION_ROLLOUT`, backend only. Exactly one explicit campaign. After enrollment is anchored, absent/malformed/expired rollout causes reconciliation denial, not free/unmanaged access. The supplied physical expiry fence is unchanged.

## Bounded normal-control acceptance after separate permission

| Check | Expected proof |
| --- | --- |
| Setup | One original request, Stripe-hosted test card only, exact $4,999, provider-confirmed receipt bound to that campaign; a replay does not create another session |
| Subscription | Exact selected offer, correct mode, no tax/discount, paid current invoice for monthly or succeeded payment for prepaid before service access |
| Prepaid regression | Session has `customer:cus_…`; completed session reconciles successfully, coverage equals the exact approved calendar interval; no recurring subscription |
| Unpaid/declined card | No paid access; keep and reconcile original request rather than creating a replacement |
| Cancellation | Monthly uses `cancel_at_period_end`, prepaid remains nonrenewing; no refund or immediate conversion |
| Failed renewal | Signed bound failure reconciles current Stripe state; past-due denies service and downloads until a verified supported state is restored; no invented grace period |
| Replay / foreign event | No second charge, event identity conflict rejects changed payload; unbound resources do not become entitlements |
| Paid end | Service/hosting denied at boundary; download-only for thirty days, then billing-only stub; no deletion authority |
| Renewal | Setup not recharged, prepaid explicit only, no new enrollment while prior enrollment/claim remains open or ambiguous |
| Withdrawal | Exact generation inventory checked, key/endpoints disabled only as approved, preserved ledger/index reconciliation |

Use Stripe's documented test cards only after explicit bounded permission. Do not type or store a real card. Do not send email, test a real provider, change DNS or touch shared SQL as part of this billing check.

Real renewal, failed-renewal and end-of-term passage are **unverified** in the current finite runtime. The normal Checkout source does not attach a Stripe test clock/customer, so Stripe Dashboard clock advancement is not an installed shortcut. Offline clock-controlled tests are useful source proof, not evidence of an operational month/year-long billing service. The release owner must choose separately reviewed lifecycle-testing authority and durable runtime behavior before claiming full client-test readiness.

Powered by Catapult Launch · catapultfr.com
