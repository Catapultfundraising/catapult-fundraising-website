# Launch operations

Source-only operating draft. No live authority, mail, provider, payment, DNS or database change is authorized by this document. Do not merge to main as part of this task.

## Release gates and ownership

Anthony is the decision owner for appointing the primary operator, backup operator and alert recipients. He is not assumed to be an alert recipient. Record actual names and monitored destinations before client testing. The appointed primary owns incidents, deletion requests and restore drills. The backup covers absence and acknowledges handoff.

The new `launch_operation_failure` event is a fixed, payload-free error signal in website `accessFailure` and the backend campaign route's exception boundary. It does not send an alert, cover every route, detect process crashes, or certify service health. Explicit disabled-feature 503 responses are not incidents. Route/platform failures outside these boundaries need platform error monitoring. An alert configuration and an acknowledged synthetic alert are release prerequisites.

## Data inventory and retention

At the reviewed backend base, Launch accounts are in `engage.cp_accounts` and saved campaign bodies and private metadata are in `engage.cp_campaigns`. Campaign bodies include donor profiles/preferences, giving, notes, source import details, supporting files/photos and generated text. ACL, screening and service sidecars can contain member/contact information, invitations, service results, website snapshots and billing evidence. Hosting and subscription registries are cross-campaign resources, not disposable tenant folders. New account-recovery owners must be inventoried again after paired integration.

Also inventory private Blob objects and manifests actually used by the release, provider-held requests/results, Vercel logs, database backups, and staff-downloaded exports. Do not assume a campaign body is the only copy or that a JSON snapshot is a backup. Approved reusable CAT knowledge is separate from client-specific campaign data.

Anthony must approve, with the privacy/legal owner:

* Active-account retention and the trigger starting post-closure retention.
* Closure/deletion grace period, request response deadline, backup expiry, log retention and necessary financial/legal retention.
* Who verifies a requester and approves an erasure or a legal hold.
* Recovery point and recovery time objectives, backup budget, drill frequency and who has restore rights.

No retention duration is silently selected here. There is no automatic purge or customer deletion endpoint in this patch. Do not advertise either as implemented.

## Deletion request procedure

1. Appointed operator verifies the requester through the existing authenticated administrator path. Record request ID, verified authority, exact account/campaign scope, legal holds and approved deadline in a restricted operational record. Do not place donor rows, passwords or invitation links in the ticket.
2. Pause outreach, paid work, hosted publication and new writes for that scope using the approved operational shutdown procedure. Verify every authority-bearing deployment and worker is stopped. Removing one environment variable or moving an alias does not revoke old immutable deployments or already accepted provider work.
3. Inventory the complete current dependency graph: owned campaign body, ACL/invitation hashes, screening/service sidecars and claims, global hosting pointers/claims, subscription/payment evidence, account/recovery tokens, private artifacts, provider copies and member references in other campaigns. Separate eraseable data from legally retained minimal evidence. Do not delete entire shared registries.
4. Have the data owner review a scope-specific transaction and a before/after verification plan on a disposable local SQL Server first. Reconcile accepted/unconfirmed operations before deletion. Approval must name exact targets and retained records. This patch intentionally does not supply a broad tenant DELETE.
5. After separate execution approval, the authorized database operator performs that reviewed transaction, then removes exact approved private artifacts/provider copies. Preserve a minimal erasure ledger outside the restored dataset so later restores can reapply completed deletions. No donor contents in the ledger.
6. Verify normal sign-in/member access, campaign list/read/write, invitation redemption, private download and hosted reader paths deny the erased material, including cross-tenant member views. Confirm restored copies cannot reappear through late provider callbacks or old snapshots. Clear/revoke recovery and account sessions through the actual integrated account owner.
7. Confirm completion to the verified requester with the backup-expiry date and any lawful retention exception. Copies previously downloaded by recipients cannot be remotely revoked. Backups expire under the approved policy, not an unsupported promise of instant backup erasure.

This is a held operator procedure. A reviewed scope-specific erasure implementation and drill are still required before claiming customer deletion is operational.

## Backup and restore

Use Azure SQL's managed automated backups and point-in-time restore as the database recovery mechanism, not a manually exported donor file. Verify the actual tier's available retention, earliest restore point, redundancy, encryption/access controls and cost in Azure. A database restore does not restore private Blob artifacts, external-provider state, deployment configuration or the erasure ledger.

1. With approval, the database operator opens Azure Portal, selects the exact Launch test database, then its backup/restore management view. Record the actual retention and earliest restore point. Do not change the tier or retention without cost approval. Do not connect this task's build worker to Azure.
2. Record the exact website/backend release pair, storage schema/version, referenced private-artifact inventory and approved configuration names. Never record secret values. Protect backups and artifacts with least-privilege operator access and approved regional/retention settings.
3. For a drill, select a point before a fictional fixture's intentional edit and choose Restore to a **new**, isolated database with an unmistakable drill name. Review the complete compute/storage quote before Create. Never overwrite the active database or silently use the shared Engage database. A copy and a point-in-time restore are not interchangeable proof.
4. Restore the separately protected private artifacts into an isolated namespace. Keep mail, Stripe, screening, PIR, hosting, schedulers and all runtime approval packages OFF. Use separate restricted drill credentials through approved secret placement. Do not load recovered credentials onto a publishing worker.
5. Before opening any restored data to users, replay the external erasure ledger and apply current member/invitation/session revocations. Restoring an old ACL must not resurrect access. Review billing/hosting registry consistency without granting new entitlement or republishing a site.
6. Run normal signed-in controls with fictional data: list/open saved campaign, reconcile cash/outstanding totals, verify notes/preferences, open approved private attachments and export with attribution. Verify a revoked member, old invite and erased fixture remain denied. Check source/body/sidecar counts and hashes privately; do not export raw donor data into logs.
7. Record restore start, data point, finish, observed loss window and time to recover. Compare with approved objectives. No automatic retry or production cutover. An approved cutover must separately freeze writers and reconcile in-flight provider receipts.
8. Delete the isolated drill resources only after explicit approval and record cleanup. A successful Azure restore action alone does not prove application recovery.

Actual backup configuration, private-artifact backup coverage and restore drill remain unverified by this source-only task.

## Failure response

Monitor both deployments for `event=launch_operation_failure` and platform 5xx/timeouts. Use platform notifications or an approved monitoring destination with a named primary and backup. No webhook URL, email address or provider credential belongs in source. Set notification routing and deduplication in that service, not per-request donor state.

For an alert: acknowledge in the restricted incident record, identify the deployment and time range, stop the affected outbound lane if receipt/commit status is ambiguous, and check retained claims/receipts before any retry. Never promise “nothing sent” after provider acceptance. Do not log caught error messages or connection strings. Escalate an unacknowledged incident to the appointed backup under the approved coverage policy.

With fictional local failures the new signal is tested. Before client testing, trigger an approved synthetic platform notification and verify actual receipt and acknowledgement by both assigned operators. No real provider call is needed for that routing test.

## Contact restrictions

The website adapter now suppresses phone/email destinations for saved Do Not Call/Email restrictions and all destinations for Do Not Contact, Do Not Solicit, exclusions, deceased indicators and ambiguous instructions. Source profile text remains intact. Per-channel restrictions and review holds are included in dashboard flags; the Contact panel explains them. Missing restriction text is not consent.

Free-text rules are deliberately conservative. Unknown instructions hold all channels for staff review. Correct the source restriction and use existing reviewed refresh controls; do not tell staff to bypass a hold by manually copying the original address. Mail-only restrictions have no postal outreach dispatcher in Launch today.

Launch currently has no donor calling/email/mail dispatcher. The survey quote email is a fixed internal quote inquiry, not donor outreach. Any future outreach integration must check `requireContactChannel` against the latest authoritative saved record immediately before dispatch, after awaited checks, and refuse an unknown or stale source. Adapter masking is not a server dispatch authorization. Downloaded files, raw saved profiles, notes and external calling systems cannot be remotely controlled by this adapter.

## Anthony's activation queue

Present one step at a time and wait for confirmation:

1. Name the primary operations owner, backup and exact monitored alert destinations.
2. Approve retention/legal-hold rules and recovery objectives. Commercial subscription terms are already settled and are not reopened.
3. Have the appointed operator open the exact Launch test database's Azure backup view and provide nonsecret retention/restore-point evidence and the cost quote. Do not ask for passwords or connect a build worker.
4. Configure platform monitoring for both Preview deployments and verify an acknowledged synthetic alert.
5. Approve an isolated fictional restore/erasure drill, including cost, exact targets and private-artifact coverage. Only then execute the independently reviewed setup.

Do not call the site client-test ready until this queue and all other release lanes have their actual acceptance evidence.

Powered by Catapult Launch · https://catapultfr.com
