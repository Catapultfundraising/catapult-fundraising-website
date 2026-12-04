# Launch survey quote email handoff

## Current source continuation

The separately reviewed execution continuation is documented in
[`launch-delivery-checkout.md`](./launch-delivery-checkout.md). It adds a
campaign administrator's request-test-delivery control, a dedicated
default-disabled authenticated route and closed backend receipt protocol.
The newer strict package reader/secure console installation contract is in
[`launch-operation-approval.md`](./launch-operation-approval.md). No package
is installed by this work; missing/invalid/expired authority stays null.
Immediate operator withdrawal remains HELD across all authority-bearing
deployments; expiry is not revocation. No mail is authorized or sent; the fixed info@ recipient and existing prepared/sending/unconfirmed/
provider-accepted distinctions remain. The historical handoff milestone below
describes the original preparation-only installation, not a claim that the
new source lacks an execution route.

## Historical original preparation-only milestone

Staff can save the existing private survey quote intake. A campaign
administrator can then confirm preparation of an email handoff to
**info@catapultfr.com**, review its exact saved message, and reopen it after
reload. Preparation is CAS-protected and deduplicated against that request.
It is explicitly **NOT SENT**; there is no send button or active dispatch route.
Viewers can read campaign history but cannot prepare or approve handoffs.

The message contains only the saved campaign name/goal, quote purpose, audience,
target response count, contact details, intake notes, and exact question/options
snapshot. These details are shown before confirmation. Donor files, individual
responses, supporting documents and other campaign notes are not included.
Private publication labels do not imply attachment-level permissions.

Email preparation is not a survey price, service order, scope/price approval,
payment, or calling-service integration. Existing service statuses and sidecars
retain their meanings. Old sidecars without `surveyEmail` remain valid; no
migration/reset or new table is required.

## Historical inert delivery source

The server-only coordinator and Resend transport follow the website's existing
`website@catapultfr.com` sender/provider pattern, not PI's separate Outlook
integration. They have no route, scheduler, default credential lookup or
environment activation switch. An ordinary browser command cannot call claim,
finish, dispatch, or manufacture a delivery receipt.

For a separately approved future installation, the coordinator requires a
deliberately supplied enabled runtime, actual-session resolver and transport.
It validates the session and current administrator/source before claiming,
durably claims before wire, and revalidates before dispatch and after awaits.
The original request-derived provider idempotency key is stable. No fallback
recipient, CRM write, automatic retry, or raw provider-error logging exists.
CAS conflict, revocation or changed source cannot silently reset a claim.

Prepared means NOT SENT. Sending or unconfirmed means reconcile the original
request, **not** retry. Accepted means only that the provider returned a valid
acceptance identifier; it does not prove inbox delivery, a quote, or service
work. Provider IDs and internal claim keys are excluded from browser history.
An unknown outcome or a lost post-send receipt retains the claim permanently.
This deliberately favors avoiding duplicate mail over automatic recovery.

## Historical activation limits / still-unapproved operations

No email or test email is authorized/sent. No keys, provider settings, PI
transport, production release, or request-mail runtime is enabled.
The paired website/backend source must first be reviewed and installed in
preview. The real Engage deployment owns the service sidecar, so the inert
website coordinator is not by itself an installed cross-host sender; a future
trusted execution path, secure credential placement, exact mail permission,
receipt reconciliation and withdrawal review are prerequisites to dispatch.
Do not add a public send endpoint to bypass these holds.

This slice has no inbox-delivery webhook, mail-status polling, automatic resend,
survey calling connection, survey-result ingestion, or paid order.
Downloaded/read data cannot be retroactively erased by role revocation.

## Focused checks

`CP_BACKEND_FIXTURE_ROOT=<exact candidate backend> node scripts/test-launch-survey-email.cjs`
exercises the actual facade/Engage JSON/backend receiver/CAS with a fictional
in-process memory backend and an injected fake provider. It never sends mail.

`NODE_PATH=<retained QA dependencies> node scripts/test-launch-survey-email-ui.cjs`
checks actual Radix controls and deferred scope denial. The existing services UI
test retains its behavior checks with the changed recipient/status text.

`node scripts/qa-launch-survey-email.cjs` uses the built local HTTPS app and
normal signup/create/save/review/reload controls, capturing desktop/mobile
proof. It uses fictional accounts in the local memory store, not a deployed
account, and verifies zero mail/payment/provider/CRM requests.
