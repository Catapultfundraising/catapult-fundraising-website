# Launch hosting authority — A-source only

This is source and fictional local SQL proof, not hosted readiness. No hosting
route, anonymous backend operation, configuration/credential loader, initializer,
operator grant endpoint, DNS transport or runtime activation is installed.
Existing publicWebsiteReadContract remains unconditional404; existing private
review/rehearsal UI and six dashboards are unchanged.

## Owner and boundaries

The fixed reserved `engage.cp_campaigns` row
`("cp-hosting-registry","cp-services-hosting-v1")` holds a version1 global
authority. CampaignHosting requires current administrator, valid existing
services anchor and exact global revision. Normal commands refuse missing or
corrupt authority. The pure empty format is for operator-reviewed genesis and
local fixtures only; it cannot reset/reinitialize through a campaign command.

The actual existing campaignAccessPort transaction compares ACL, campaign body,
services body and global body in one transaction. The fixed global missing-row
range lock is exercised on real local SQL. No ordinary get/save/list command
accepts the reserved ID; ordinary list/CAT payloads exclude the prefix.
Existing unrelated rows and sidecars remain untouched.

Claims use exact canonical hosts and permanent tombstones; no transfer or
automatic release. Each command hashes its actual normalized content and
scope, not a caller digest. Exact replay returns the receipt/current stored
state without mutation; it cannot republish, reactivate a grant or reopen.

100claims,1000receipts and1MiB are technical ceilings. Forward operations stop
at900receipts/512KiB. At most100 bounded terminal receipts and512KiB remain for
closure. Withdrawal clears pointer, verification and grant together, without
requiring active grant, fresh draft source or forward capacity. It still
requires a current administrator and atomic current source/services/ACL/global
CAS. Corruption fails closed, never resets.

## Operator proof, public projection and diagnostic

HostingApproval is an internal operator-supplied contract, **not authentication
by possession of an object**. Its default getter is null and no runtime
installer/browser path exists. Future integration must establish the reviewed
operator authority and secure release installation separately.

Managed ownership attests exact job/branch/release/host/claim/TLS. Client-domain
proof additionally uses a32-byte challenge, exact claim-bound hash and24hour
expiry; only the public DNS token is returned once, while storage retains its
hash. Pure helpers consume authoritative operator-provided TXT chunks; they
do not query DNS. Approval binds the ownership digest, exact campaign/host/
claim, paired releases and a no-charge preview grant of at most20minutes.
Fictional evidence is never represented as actual Vercel/DNS/TLS proof.

The source reader takes only trusted host/path/method, not tenant/snapshot
selectors. Default denies before I/O. Explicit fictional injection in tests
demonstrates exact-host, grant, verification, public snapshot/hash and private
withdrawal checks plus post-await revalidation. It returns only immutable
approved public HTML, no TenantRecord or private services data. Unknown/
forwarded hosts and nonroot/private routes deny with no-store/no-referrer/
nosniff, never marketing/login fallback. New draft edits do not auto-publish.
Already delivered/in-flight HTML cannot be recalled.

The closed diagnostic reads no process.env and has no installed driver,
configuration reader or route. Default release/window approval denies before
configuration. A fictional injected shared configuration produces parse-only
and never connects. The fixed identity SELECT branch remains source-only and
requires a separate reviewed A-discovery release; no shared bootstrap,
arbitrary SQL, business rows, retry or raw errors. Pool-close failure refuses
rather than reporting clean success.

## Actual local proof

Run only on the authorized retained worker, with SQL Server2022 installed and
configured for loopback127.0.0.1:14331. No cloud DB, shared connection or customer
data. The test launches its own local Developer engine with a fictional
password and an explicit environment, and stops if its dedicated database
already exists. No shared-state cleanup/reset is permitted.

Set CP_BACKEND_FIXTURE_ROOT to the sealed backend fixture containing the
candidate lib/campaignPlatform.ts. The test redirects its shared model imports
to the byte-identical website candidates and replaces shared DB/bootstrap
modules with throwing stubs. It invokes the actual transaction factory with
an explicit loopback pool; global HTTP is forbidden. Run:

    CP_BACKEND_FIXTURE_ROOT=/path/to/sealed-backend-fixture \
      node scripts/test-launch-hosting-authority.cjs

Default web/backend types, focused engine receipts and exact source hashes
belong in the review bundle. No source push or deployment follows from these
tests. Shared physical-store discovery, fixture re-entry, actual eligibility,
operator permissions, domain/branch/TLS setup and any public run remain held.
