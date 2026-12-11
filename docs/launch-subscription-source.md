# Launch subscription lifecycle source candidate

This is default-off TEST-only source. It does not install approval, billing,
hosting, storage or provider resources. The strict server-only package readers
and separate finite rollout contract are documented in
[`launch-authority-bridge.md`](./launch-authority-bridge.md). Missing authority
refuses; existing unrelated unbilled campaigns retain their current behavior.
The exact sandbox preparation package and remaining gates are in
[`launch-stripe-sandbox.md`](./launch-stripe-sandbox.md). Training is not
purchasable through the installed setup-only authority.

## Commercial terms and scope

The server catalog owns $1,299/month without hosting and $1,499/month with
hosting. Twelve months prepaid receives 20% off the subscription only:
$12,470.40 or $14,390.40. Guided setup is $4,999 for each new campaign, not an
organization-wide credit. Training is separate. A new TEST enrollment requires
that campaign's own confirmed TEST guided-setup receipt. A renewal does not
charge setup again. A paid, open, creating or ambiguous setup claim cannot be
discarded to open a second setup checkout.

Cancellation is at paid-period end. Unused prepaid time is not refunded.
Prepaid annual coverage expires unless renewed explicitly; there is no
automatic renewal or monthly conversion. Thirty days of downloads follow
service end. These are approved terms, not activation authority.

Activation anchors, monthly first-coverage rule, past-due/dunning behavior,
plan changes/proration, exceptional refund/dispute resolution, retention and
existing-unbilled rollout have no invented defaults. The current finite TEST
approval must explicitly supply its supported activation rule/calendar anchor.
Unsupported paths remain unavailable.

## Storage authority

All rows reuse the reserved `cp-services-` namespace in `engage.cp_campaigns`;
there is no DDL or new table. Ordinary campaign IDs, lists and AI exclude that
namespace.

`subscriptionCommit` is the administrator-only enrollment/creation/cancellation
transition. Its storage validator preserves all previous rows, financial
observations, events, monetary facts and receipt history; it cannot write
campaign bodies, role grants or unrelated service fields. Enrollment closure
is checked again by storage, using the source clock, not a caller-supplied
future creation date.

`subscriptionReceipt` accepts only an existing ref/enrollment, pre-retrieval
CAS baseline, validated factual snapshot, financial facts and optional event
identity/digest. `subscriptionFailure` preserves a bounded, safe unresolved
signed-event digest/stage without inventing any amount or successful receipt.
Neither accepts an actor, arbitrary services JSON, ACL, body, screening or
hosting mutation. No former owner or administrator is impersonated. The
physical writer has a private receipt branch; no generic commit flag exposes
it. A later successful receipt may coexist with its earlier unresolved audit
record. Changed event payloads conflict.

The fixed private global index binds TEST account/resource to enrollment/ref
and the digest of the complete retained subscription history. Session,
subscription, invoice, payment, charge, refund, dispute and successful-event
bindings cannot be reassigned. A customer may have multiple separately bound
purchases within the same owning tenant; a customer ID never grants access.
Global index, services and ACL/body preconditions are checked atomically.
Missing/corrupt anchors do not reset a purchase. Generic service commits cannot
edit subscription history or remove existing setup evidence.

These guards protect the application's source-owned transitions. They are not
a claim to detect arbitrary coordinated out-of-band database corruption or
manual rewrites of multiple protected rows.

## Financial event handling

The pinned provider version remains `2024-06-20`. Current authoritative retrieval
is separate from historical event-parent retrieval. An old invoice, charge,
refund or dispute must resolve through its payment, customer and exact
subscription/line/period relationships. Event payload metadata does not select
a campaign or establish payment.

Integer gross, paid, discount, tax, refunded and disputed cents are retained
separately. A charge's disputed amount is `null` when only its boolean dispute
flag is known, never an invented full disputed amount. Refund and dispute
objects preserve requested/source amounts and statuses, including pending
refunds. Append-only receipt records retain observation times and references
to the exact monetary facts. Historical verified funded intervals remain
available without filling gaps. A later paid event cannot erase a prior refund
or dispute. Exceptional outcomes remain reconciliation-only, not automatic
service restoration, credits or new checkout eligibility.

Unresolved signed events do not count as successfully applied events or claim
foreign resource ownership. Replays may retry read-only reconciliation but
never create another charge; identical unresolved receipts dedupe. Unresolved
events block replacement enrollment until reconciled.

## Operation and UI integration

An explicit reviewed rollout scope distinguishes `required` from `unbilled`.
An omitted scope preserves existing behavior; it is not silently billed.
Malformed or conflicting scope entries refuse. A required but unpaid campaign
has no paid service or download entitlement, while its administrator retains a
billing-only entry. After the download window, campaign lists expose only a
minimal billing stub, not donors, case material, notes or attachments.

Paid editing, AI, screening/service mutations and hosting eligibility are
checked at their server owners. Ordinary physical mutations are fenced against
the same services/index snapshot. Team access removal and billing recovery
remain separate from paid service, including during download-only periods.
Hosting eligibility is commercial only; it does not authorize publication,
DNS, provisioning or withdrawal.

Browser exports use the existing before/after authorization lease with an
explicit download operation. Scope/role/billing changes invalidate the existing
generation and child controls. Previously downloaded or cached data cannot be
retroactively erased. The source does not claim otherwise.

The separate administrator billing controls load real server history, send only
closed selections/commands, show uncertainty and use Stripe-hosted TEST card
entry with no-referrer links. They never accept card numbers or a local
paid-success flag. Staff/viewers cannot enroll or cancel. Existing setup-only
approval cannot enable subscriptions.

## Proof and holds

Finite composed tests use the actual website sender, backend receiver,
subscription runtime, ledger and physical in-memory storage owner with fictional
provider HTTP. The SQL statement is exercised through an injected no-DDL
recorder, not a new database connection or engine trial. Rendered UI tests use
the actual React controls and deferred fictional responses.

Both unchanged-default TypeScript configurations and narrow changed-path lint
must pass on the sealed source. Prior unchanged builds, payment/database/CAT
acceptance are reused. No bundle rebuild is claimed for this increment.

Publication, provider compatibility/permissions, TEST catalog/webhook resources,
runtime credential/configuration, SQL storage/grants, rollout/installation and
all production actions require their separate parent-owned approvals. Source
acceptance is not operational activation.
