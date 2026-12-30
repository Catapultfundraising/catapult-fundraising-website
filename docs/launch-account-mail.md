# Launch account email: held Preview activation package

This source is disabled by default. Installing it does not authorize a send, a database change, production, a merge, DNS or a credential operation. Use the existing Resend sender, `Catapult Launch <website@catapultfr.com>`. No new mail vendor or secret is required.

## What is installed

- New accounts stay pending. Signup does not issue a session. A verification link proves mailbox control before normal sign-in.
- Verification lasts 24 hours. Password recovery lasts 30 minutes. Both are random, hash-only at rest, account/tenant/purpose bound, one-use and replaced by a newer account link. There is a durable one-minute per-account request cooldown.
- Recovery changes the stored salted password hash and credential epoch. Old cookies fail their next server session check. Old passwords cannot acquire the new epoch even if recovery wins during sign-in.
- Existing accounts are not silently grandfathered as mailbox verified. When security is enabled, they must verify or complete password recovery. Existing cookies without an epoch stop working.
- Automated invitations reuse the existing seven-day, one-use, email/campaign-bound ACL token. The live administrator role and pending invitation are rechecked immediately before dispatch. Revocation prevents redemption, including an email already accepted by the provider.
- Private tokens use URL fragments. The Launch parser-time privacy boundary removes them before provider bootstraps and handles same-document changes. Account help is under the existing private Launch namespace.
- Provider acceptance is not inbox delivery. Timeouts remain unconfirmed, with no automatic retry.

## Separate controls

`CP_ACCOUNT_SECURITY_ENABLED=true` enables verified sign-in and credential-epoch validation. It requires the additive account schema first. It is separate from sending permission. **Once used, leave this control enabled. Turning it off returns to legacy authentication and can re-admit old cookies. It is not a safe rollback or send-disable switch.**

`CP_ACCOUNT_MAIL_APPROVAL` is a nonsecret, separately reviewed JSON installation package, not a caller request. Without a valid package there are zero account-mail sends and signup returns503. Both sides parse the same package against their own exact Preview branch and release. It permits only named recipients in a bounded window of at most24 hours. It never permits Production.

Template, intentionally invalid until the integrator replaces every placeholder:

```json
{
  "v": 1,
  "purpose": "launch-account-mail",
  "environment": "preview",
  "websiteRelease": "<exact final website commit, 40 lowercase hex>",
  "backendRelease": "<exact final backend commit, 40 lowercase hex>",
  "origin": "https://<approved website branch alias>.vercel.app",
  "issuedAt": "<integer Unix milliseconds, not a string>",
  "expiresAt": "<integer Unix milliseconds, not a string>",
  "recipients": ["<existing retained fictional mailbox Anthony controls>", "<second authorized test mailbox>"]
}
```

The origin must be the exact HTTPS origin, without a trailing slash, path, query or fragment. Use the existing final branch alias, not a new domain. Prefer a short reviewed test window. This package limits releases, time and recipients. It does not implement a global send-count allowance or a bulk-mail runner. The per-instance IP brake is supplemental, not a distributed anti-abuse service.

## Operator sequence

The main assistant must give Anthony **one step at a time and wait for confirmation**. Do not dump this whole procedure as a setup request. Reuse the settled retained fictional account, recoverable mailbox and test database. Do not request another commercial decision, account or database.

1. **Integrator:** independently review and apply the paired source patches at their stated base heads. Resolve only the additive shared route imports/case if another lane touches that route. Do not alter `lib/campaignPlatform.ts` or its installed rollout-expiry fence. Push only the existing Preview branches, never main. Confirm both exact deployments are READY with all account sending authority absent.
2. **Integrator:** inventory all reachable website/backend Preview generations, including same-SHA redeployments, old pre-security deployments and immutable URLs. Prepare an exact protection/removal/withdrawal plan for every generation that could retain old authentication or sending authority. Alias movement, environment removal and a new build do not revoke an older immutable deployment.
3. **Anthony, database approval only:** approve the additive nullable `engage.cp_accounts.account_security nvarchar(max)` column on the already approved disposable Launch test database. No existing account or campaign values are migrated or declared verified.
4. **Authorized database operator:** engine-test `docs/Account security migration.sql` and its target/schema preconditions on disposable SQL Server2022 first. The supplied batch intentionally refuses with `HOLD`. After exact target approval only, remove the first `THROW 51000...` line and execute once in the approved test database's Query Editor. Expected result: one nullable column added, or no change if already present; existing account/campaign rows preserved. Do not run it on shared/production Azure. Engine execution was not performed in this source lane.
5. **Anthony in Vercel:** open the backend application, then Settings, then Environment Variables. Add `CP_ACCOUNT_SECURITY_ENABLED` with value `true`, scoped only to Preview and `feat/campaign-platform-store`. No approval package yet. Do not open or copy any secret value. Pause for confirmation.
6. **Anthony in Vercel:** do the same on the website, scoped only to Preview and `campaign-platform-slice`. Confirm `RESEND_API_KEY` is already available to that Preview scope by its name and scope only. If it is not, stop for a separately approved secret-placement step through the normal secure Vercel UI. Never place a key in chat, a report or this package.
7. **Integrator/operator:** redeploy both exact releases, complete the previously approved old-generation protection/removal plan, and check default-off behavior. Signup, verification-mail requests and automatic invitation sends must remain disabled. Unverified existing accounts must not sign in. Confirm normal saved campaign operations remain unavailable until the retained account verifies.
8. **Anthony, send approval:** approve the exact existing retained mailbox, second controlled test mailbox, exact three test actions, final website/backend commits, origin and short window: one verification, one password-recovery email and one campaign invitation. The main assistant records that permission separately. This source packet does not grant it.
9. **Integrator:** produce the exact nonsecret approval JSON from the two final commits and approved inputs. Validate it offline with `parseAccountMailApproval` for both runtime tuples. Anthony then opens backend Settings, Environment Variables, adds `CP_ACCOUNT_MAIL_APPROVAL` with this exact JSON for its named Preview branch, and confirms. Repeat the website UI step only after that confirmation. Redeploy those same SHAs and inventory every resulting authority-bearing generation. Never echo runtime metadata as a substitute for reviewed release identity.
10. **Anthony through normal controls:** open the approved `/campaign-platform-preview/account` route. Request verification for the retained fictional mailbox, open the actual received email and confirm it. Return to Launch and sign in normally. This is the first operational mailbox-ownership test, not proved by offline tests. Inspect actual message sender, link origin and attribution.
11. **Anthony through normal controls:** request password recovery, open the actual received email and choose a new password privately. Confirm the prior normal browser cookie and old password no longer work, then sign in normally with the new password. Do not save the password in any artifact.
12. **Anthony through normal campaign access controls:** email one invitation to the second approved mailbox. Verify the received message's sender and origin. Sign in as that verified recipient and accept only the intended campaign; then check one-use behavior. Test revocation using a private manual invitation so no extra provider send is needed. Expiry boundaries are already covered offline.
13. **Operator:** withdraw the mail approval from both applications and disable/remove **every** authority-bearing generation from the recorded inventory, including immutable URLs. Redeploy without the package, retain security enforcement and the schema, and verify all listed old URLs cannot send. Do not use `CP_ACCOUNT_SECURITY_ENABLED=false`, expiry alone or alias movement as withdrawal proof.

## Limits that remain before client testing

No real inbox/provider/database acceptance, deployed ingress tuple, ordinary browser UI walk-through, distributed abuse/load test or production activation was performed here. Password recovery is mailbox based; recovery without access to that mailbox needs a separate operator identity-verification policy. A reset/revocation blocks subsequent server checks, not a request already authorized or files already downloaded. Removing email authority does not undo a message already accepted by Resend.

The additive migration is held and unverified on a SQL engine. The source package supports an allowlisted Preview test, not unrestricted live enrollment or production mail. The main assistant must reconcile this lane with all other full-release lanes before calling the site client-test-ready.
