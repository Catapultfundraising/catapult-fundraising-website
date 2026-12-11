# Launch survey execution and hosted TEST checkout — source only

Approval getters now use the strict server-only package reader documented in
[`launch-operation-approval.md`](./launch-operation-approval.md). No operation
package is installed by this source work. Absent, malformed, expired or foreign-
runtime packages remain null. No generic environment flag, browser field,
webhook, signed return URL, bearer alone or draft selection enables them. No mail or payment operation was run in this build.
The six-path accepted hosting checker remains separate, uncommitted and
unpublished. Nothing here enables hosting, PIRs, screening or recurring billing.

## Survey

The current Launch session and same-origin JSON route
`POST /api/campaign-platform/survey-delivery` requires the exact request ID,
campaign ref and explicit confirmation. Its null gate precedes session,
configuration, store and provider access. The sender uses the established
website Resend runtime (`RESEND_API_KEY`, server only), not Outlook, CRM or a new
mailbox. Sender: `Catapult Fundraising Website <website@catapultfr.com>`.
Recipient is fixed **info@catapultfr.com**; there is no recipient override.

The closed bearer-authenticated backend `campaignSurveyDelivery` action accepts
only context/claim/finish, with strict fields and the approved actor, ref,
request and immutable mail key. It is not exposed by normal `services`.
Existing server-owned services history and ACL/body/services CAS durably
reserve the reviewed message before one provider POST, retain its original
idempotency key, and store a valid provider acceptance ID. Normal campaign
lists/AI never receive these sidecars; browser service history omits provider
IDs and mail keys. Inquiry content remains the existing allowlisted snapshot;
donor files, individual responses and unrelated private attachments stay out.

Absolute finite approval, session and role/source are rechecked after awaits,
immediately before dispatch and before/after receipt writes. A delayed response,
revocation, expired window, failed CAS or lost provider receipt never resets a
claim. `sending`/`unconfirmed` means **reconcile, do not resend**.
`accepted` proves provider acceptance only, not inbox delivery, a quote,
survey work, order or calling integration. Already-dispatched mail cannot be
recalled by revocation. Receipt writes denied after window/source/role change
leave the reserved claim for separately authorized reconciliation.

## TEST checkout

An administrator-only campaign panel connects to the same-origin
`POST /api/campaign-platform/checkout` route and closed backend
`campaignTestCheckout` action. It accepts only a boolean optional two-session
remote training selection, a 64-hex request reference, confirmation and exact
campaign. It accepts no browser amount, price, entitlement or session override.
The separately approved finite package permits one exact new request reference and one
fictional actor/campaign in a maximum ten-minute preview window.

Only guided setup $4,999, optionally remote training $1,299, is included in this
one-time **test** purchase. Prices are verified against the corresponding
reviewed offer before any provider POST. Monthly/hosting selections remain
estimates: no subscriptions, minimum term, cancellation policy, tax policy,
travel amount, credit balance or live commerce is invented. In-person training,
PIRs and screening are not purchased here. This source does not reuse PI credit
blocks, live PI prices or existing external payment links.

The fixed Stripe REST adapter requires `sk_test_`, exact approved account ID,
`balance.livemode=false`, active non-live one-time USD prices with exact
amounts, per-unit quantity1 and no recurring/custom quantity transform.
It creates only hosted card `mode=payment` sessions; no raw card input,
storage, customer mailbox, receipt email, discount, shipping, tax calculation,
subscription or off-session setup is supplied. Test catalog/keys are not
configured or created by this build.

Claims are durable before provider creation using the existing services
sidecar, atomic ACL/body/services CAS and immutable server-derived provider
idempotency key. Duplicate requests do not repeat creation. Unknown outcomes
retain `creating`/`unconfirmed`; there is no automatic retry. The administrator
can load the latest persisted test receipt after returning/reopening.

Confirmation never trusts a success URL or browser paid flag. It retrieves
the saved `cs_test_` session and exact line items server-side, re-verifies
account/mode/catalog, exact key/ID/total/currency, paid/complete status and
prices/quantities. Raw Stripe webhooks use their own exact middleware exception,
default-null source gate, bounded fatal UTF-8 body and timestamped HMAC, then
the same authoritative session retrieval. Event IDs are append-only/deduped;
concurrent receipts fail CAS rather than overwrite. A failed/lost receipt
requires reload/reconciliation, not another payment.

Only `{mode:"test", guidedSetup:true, remoteTraining:boolean}` is persisted.
No production or preview feature gate reads this as live paid access. Nothing
grants hosting, subscriptions, PIR, screening, or PI access. Historical service,
website-review and survey records remain byte-preserved by each ledger write.
Legacy service sidecars without test history remain valid; malformed history
fails closed without reset.

## Operational blockers — not solved by a source PASS

Fresh read-only discovery finds the only connected Stripe operator still
`livemode=true`. No verified isolated test account/catalog/runtime exists.
Do not attempt Checkout Sessions through that operator. The new backend
server-only setting names `LAUNCH_STRIPE_TEST_SECRET_KEY` and
`LAUNCH_STRIPE_TEST_WEBHOOK_SECRET` describe the proposed secure runtime
contract, **not existing configuration**. No value was inspected/copied.

Both lanes still require separately approved source installation, paired exact
preview release identification, exact secure package placement, approved
operator/session and secure runtime credentials. The new reader/console
installation contract is source preparation only, not runtime activation. It
never infers approval from self-echoed runtime metadata. Immediate operator
withdrawal remains HELD until all authority-bearing deployment generations,
exact deletion/alias safety and in-flight reconciliation are reviewed. Expiry
is not revocation; env removal/redeploy does not disable old deployments. Do
not install a package or use a future self-SHA/generic flag as a shortcut.

## Bounded survey test-send approval package (HELD; not executable)

Before asking to execute, identify exact reviewed website/backend deployments,
their approved origins, normal fictional campaign administrator/session, one
saved reviewed survey request ID and mail key, and exact message digest.
The operator sees the existing saved message including reply-to, questions and
notes; recipient remains info@. Confirm the existing Resend sender credential
is supported server-side without exposing its value. Resolve the independent
approval installation and complete all-generation withdrawal/alias safety
package first; source validation alone does not establish either runtime action.

The eventual explicit ask is: “May we send this one reviewed fictional survey
quote inquiry to info@catapultfr.com through the website sender, once, during
the specified short preview test window, retaining the provider acceptance or
unconfirmed receipt, with no survey order or calling work?”

Choose absolute window only with execution approval, maximum10minutes.
Permit one exact logical mail claim and at most one provider POST; no
automatic retry, alternate recipient, CRM fallback or broad lookup. Local
normal-control save/review and any live store reads need their own approved
runtime/target scope; the prior shared-SQL operational hold is NOT lifted.
Preserve original request/status before and after. Record only allowlisted
receipt stage/status/ID, release identity and safe counts, not key/config/raw
provider errors. Ambiguity, source/role drift or expiry means STOP, preserve
claim, and ask before reconciliation. End by disabling approval and proving
the same route denies without further dispatch. Session/preflight/installation/
withdrawal actions must be counted/approved before this card is called ready.

For checkout, a separate bounded execution ask additionally needs verified
isolated non-live account/catalog, test secret/webhook placement, exact one
request reference and fictional card test path. No live/recurring permission
follows from survey approval or offline checkout tests.

## Focused source proof

`CP_BACKEND_FIXTURE_ROOT=<exact backend candidate> node scripts/test-launch-delivery-checkout.cjs`
composes actual website execution, actual Engage JSON and backend receiver,
real in-memory atomic persistence and actual provider serialization, with only
in-process fictional provider wires. No SQL/network/provider writes.

`NODE_PATH=<retained QA dependencies> node scripts/test-launch-delivery-checkout-ui.cjs`
renders actual controls/deferred responses. Reuse the existing survey core/UI
and services UI checks for regression; unchanged broad suites are not needed.
