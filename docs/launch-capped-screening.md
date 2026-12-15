# Launch: held, one-person screening test

**DEFAULT OFF. This release is source/synthetic evidence, not SQL-engine
acceptance, provisioning, a vendor operation, or permission to activate.**

## Owners and limits

- `campaignAccessPort(connection?)` owns the existing CP transaction once.
  Ordinary callers retain the original connection/bootstrap behavior. Only the
  explicitly approved test/acceptance adapters inject `campaign-sql.server`.
- The dedicated connection imports the SQL driver lazily and never calls the
  shared pool, table ensure, index initializer, memory fallback, or retry logic.
  It requires exact driver-parsed server/database/user and observed
  `SERVERPROPERTY('ServerName')` / `DB_NAME()` / `CURRENT_USER`, existing CP
  tables and required object rights. Matching these values is **not** proof of
  physical isolation; the target/principal must be independently approved.
- `screening-test-policy` requires the exact actor, campaign, stable person,
  prepared request, immutable input/previous-evidence digests, absolute window,
  paired preview releases, and verified tariff evidence with explicit operation
  ceilings. Unknown prices stop before a call. One search plus two stored reads
  must fit 100 cents. Zero requires explicit verified evidence too.
- A claim reserves its full operation ceiling **before** an external await, in
  the same CAS/transaction as ACL/source/screening. The fixed reserved row
  `cp-screening-test/cp-screen-test-budget-v1` prevents a different campaign,
  request, plan or configuration from obtaining a fresh test budget in that
  physical store. The campaign ACL and registry also positively anchor it.
  Approval of that exact reserved namespace is part of future storage approval.
- Timeouts, pre-wire failure, lease expiry, missing stored results and uncertain
  outcomes never refund or clear reservations. Recovery is only the original
  stored request ID, never another search. Ordinary claim/recovery cannot take
  over a test-bound request. No hidden retries or automatic stored reads.
- Scope expiry stops new claims, validation and provider operations. Only
  status and completion of an original, still-valid claim/reservation may use
  the receipt-only SQL port after expiry. It cannot extend the scope, reserve
  another operation, bypass role/source checks, or refund the budget.

## Closed interfaces

The signed-session, same-origin JSON website endpoint
`/api/campaign-platform/screening-test` accepts **only**
`{"op":"status"}`, `{"op":"submit"}` or `{"op":"recover"}`.
No browser supplies actor, target, campaign, prices, releases, input, SQL or
fault controls. Current server scope getters return `null`; operation gates
are `false`. Thus a valid signed-in request receives 503 before store/provider
construction. The existing safe bulk UI remains planning-only and cannot
dispatch this test or the general batch.

Backend `campaignScreening` test commands use the dedicated port and exact
server-owned scope. The existing server-to-server bearer boundary remains.
`campaignStorageAcceptance` accepts only authenticated actor and named scenario
`preflight` or `transaction`, never SQL or fault parameters. It uses a separate
approved scope and an existing conspicuously synthetic fixture, exact body and
identity digest, owned `cp-storage-test-*` namespace, and paired preview release.
It does not create an account, seed a fixture, delete rows or reset a run.

The transaction scenario uses the real transaction owner for competing claims,
synthetic reviewed evidence, exact source/money/manual-field preservation, and
a fixed server-owned NULL-name failure after sidecar updates. Only SQL error
515 plus exact body/ACL/registry equality can certify rollback. A mocked driver
passing this protocol is **not** actual-engine proof. A partial/previous fixture
is retained and refused; approved cleanup/reconciliation is separate.

## Activation prerequisites — all held

1. Approve exact physical target, parsed/observed principal mapping (currently
   both must match the configured principal), existing schema/object rights,
   synthetic account/campaign and fixed ledger namespaces, access and cleanup.
2. Approve and run the closed actual-engine scenarios through this no-DDL
   owner. No diagnostic through the shared cold pool is certified no-DDL.
3. Confirm endpoint-specific entitlement/rates for detailed search/store/fetch.
   Approve the particular one-person identity, request/input digests and expiry.
4. Review a **server-only** configuration binding for the final paired release
   SHAs. Current source getters deliberately remain null; no environment flag
   silently activates them. Do not hardcode a self-referential own-commit SHA:
   protected nonsecret configuration is supplied after the reviewed source SHA
   is known, and must not reset the already anchored ledger.
5. Provision any separate DS preview key directly through approved encrypted
   branch-preview settings. `createApprovedTestProvider` is a minimal guarded
   constructor; only after valid scope/release and explicit operation gates
   does it request `LAUNCH_DS_PREVIEW_API_KEY`. Never extract a connector key,
   put it in chat/scripts/logs, or use a general connector as a runtime proxy.
6. First test is manual only: <=1 new search + <=2 original-ID stored reads,
   <=$1 reserved ceilings. No scheduler, full-file activation, customer charge,
   billing, new service, schema, production merge or production release.

Changing the approved physical store is not a recovery/reset mechanism. A new
physical target cannot inherit this ledger automatically and requires separate
review; this code makes no cross-database global-spend guarantee.
