# Launch durable screening — preview code, disabled

This is not an activated DonorSearch service, a paid-screening allowance or a verified identity-matching service. No real screening submission or stored-profile read was made to implement or test it.

## Owners and boundaries

* `screening-source.ts` projects the saved person's stable CPTID/record key, supplied first/last name, state and optional address. It never splits a display name or guesses missing identity. It protects server-reviewed evidence from ordinary saves, including stale overwrite, deletion/duplication/rebinding of a protected person, and automatic confidence restoration.
* Paired `screening-model.ts` uses an existing-table reserved `cp-screen-<campaign hash>` sidecar. The initial sidecar is anchored positively in the existing ACL record. A missing/corrupt/orphan registry fails closed, never resets paid history.
* A manifest binds campaign partition, stable person/source identity, canonical actual input, original rating snapshot, random non-PII 20-character provider ID and staff actor. A SHA256 input digest is verified against the canonical actual payload, not accepted as a caller's claimed digest.
* `CampaignScreening` implements prepare/deduplicate, one-use actor-bound claim, pre-wire source/role validation, result/ambiguity completion, GET-only recovery and explicit identity-evidence accept/reject. Claims store only token hashes, expire after120seconds, and never permit resubmission after a submission was claimed. Expiry/timeout/redirect/unknown outcome means recovery only. A missing stored profile never becomes permission to resend.
* `AccessPort.commit` compares ACL, exact campaign body and exact sidecar snapshot before any mutation under the same atomic transaction. SQL uses existing `engage.cp_campaigns`, `UPDLOCK,HOLDLOCK`, length+binary CAS, rollback and `qOnce` with no retry. No table/schema change or provisioning is added.
* The authoritative owner remains the stored campaign partition; body/profile fields cannot grant permissions. All protocol operations require administrator/staff; viewers are campaign-wide readers but cannot see/use this screening workflow. Reserved IDs are refused by normal campaign get/save/list and access paths. Sidecar history/claims are not included in normal campaign lists, team lists, CAT or public pages.
* `screening-coordinator.server.ts` injects a provider; it has no default environment/key lookup. It durably claims before submission, revalidates permission/source immediately before the external await and checks again on completion. Ambiguous errors are safe enums/messages, not raw URLs/provider errors. Permission/source may change while the provider is processing; completion then denies or becomes stale and never applies evidence.
* `screening-transport.server.ts` implements the documented v2.1 `Store=1,Detail=1` submission and v2 stored-profile fetch. It has separate explicit enable/key and paid-submit gates, no redirects/retries, bounded timeout/body, no-referrer/no-store, and an allowlisted summary plus underlying identity evidence. Only documented source fields are kept. Philanthropy recipient geography is not misrepresented as donor location; foundation/nonprofit addresses are labeled organization business addresses.
* Returned evidence never auto-applies. Explicit staff review requires a reason, confirmation, underlying identity evidence and a capacity estimate. Acceptance saves DS evidence/provenance only, atomically with the manifest; gifts, payments, manual asks, notes and assignments remain unchanged. An accepted identity is a staff decision, not provider-certified wealth or willingness. The documented new provider estimate horizon is five years; legacy supplied evidence may have a different/unknown horizon.
* `CampaignScreeningPanel` contains the preparatory/history/submission/recovery/review workflow and scoped deferred-response guards. It makes no request merely by opening. The current public facade deliberately returns503 for allowed actions because runtime is off; no prepare/paid/review controls appear without a successful capability/history response. A status button truthfully reports no provider call. Old-scope responses/denials cannot update a newly mounted campaign/account.

## State and technical bounds

Queued → submitting → review-required → accepted/rejected. An ambiguous/expired claim becomes recovery-required. Changed source/rating becomes stale. Only an explicit stored-profile read can recover an uncertain submission; there is no automatic recovery scheduler.

5000manifests/6MB registry and120-second leases are technical safety bounds, **not commercial entitlements or included credits**. There is no automatic archive/reset. Exact identity/input preparation deduplicates against saved history; a deliberately repeated re-screen of unchanged input is not supplied in this release. Do not delete sidecars to bypass these safeguards.

## Activation still requires separately approved decisions/work

1. Approved deployment credential/transport owner (the existing SDK GET connector is not executable inside deployed Next.js); no credentials were copied into either app.
2. Confirmation of detailed/store entitlement and submission/retrieval charging terms, plus authorization for bounded fictional vendor wire verification. Stored reads are separately gated; they are not represented as free.
3. Explicit runtime activation and provider binding. The website screening route currently hardcodes `enabled:false,allowPaidSubmission:false,allowStoredRead:false`, with no provider. It is not an environment flag silently provisioned by this change.
4. A live SQL-backed screening transaction/provider acceptance test after the above approvals. Current transport tests use the real paired HTTP/storage implementation with fictional backend memory and injected provider responses; SQL checks verify generated locking/CAS/dispatch, **not execution by a SQL engine**. Ordinary SQL-backed campaign save/reload should be independently checked on the final preview head.
5. Intentional re-screen/archive/recovery operator policies if needed beyond this bounded first version. No paid retries, bulk charging, automatic batching, identity autoacceptance or new billing product is implied.

## Targeted checks

*15durable model tests: identities, deduplication, claims/races, roles/isolation, replay, summary-only refusal, explicit application, provenance/normal-save preservation, legacy opaque-body compatibility, source changes, recovery, corrupt/missing anchors, in-flight ordinary save versus review.
*4coordinator tests +7protocol tests: default off, independent operation gates, ambiguous no-resend/GET-only recovery, revoked-before-wire zero calls, post-await role/source races, actual documented fictional wire, response bounds, safe diagnostics and hyphen/C0 behavior.
* Actual EngageStore → backend POST → backend memory test: nested body contract, durable workflow, explicit review, protected ordinary saves, reserved IDs, revoked/viewer/outsider denial and no raw tokens in list/team/main campaign.
* Actual rendered panel test: no opening side effects, off503, preparation scope, stale-denial suppression, current denial and viewer absence.
*38existing rendered host/team scope regressions retained.
* Actual built local HTTPS first-gift controls/save/reload/download/mobile plus screening status503; fictional stored evidence only.

No AI/provider/report suite is broadly repeated. Existing six live dashboards and shared default chart algorithms are unchanged.
