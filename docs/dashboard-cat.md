# Employee CAT — bounded semantic read preview

Review-only shared CAT icon/drawer on JAG, CSNF, PVAS, WCBHC, BAQ and IMAS. PR215 and paired Engage PR122 remain unmerged. No production rollout or Launch branch/store/auth/ACL change. Launch PR214 / Engage PR121 are not dependencies to merge wholesale.

## Request and trust boundaries

Six fixed `/api/{client}-data-assistant` POST routes use each dashboard's existing `is*DataAuthed` before body parsing/provider/read and again before returning. Same-origin JSON; streamed24000-byte bound; exact browser body `{messages,recordId?}`; at most10 messages/2000characters each. No browser client/prompt/facts/query/SQL/destination/action selector. Client/record changes clear scope and abort/fence pending replies through the existing URL-state owner (not Next cached search params).

The existing approved employee proxy receives exact `{client,system,messages,mode:"plan"}` for planning/review and legacy `{client,system,messages}` for knowledge. Same service bearer/provider/model. Backend owns a fixed strict response_format schema; website independently parses/validates all keys/types/values. No model tools, SQL, data connection, record action, caller-selected schema/provider, new permission or Launch actor.

## Semantic read pipeline

1. Planner receives user turns only, current client/selected-record hint and finite field catalog. No donor-file rows, assistant facts or credentials.
2. Validate exact typed plan; reject unknown fields/operators/keys instead of dropping filters.
3. Independent execution fences: latest explicit numeric offset; latest explicit quoted literal notes search; recognized explicit numeric field/operator/value grounding. These are supplementary constraints, not another primary question dispatcher or universal natural-language parser.
4. A separate skeptical verifier compares EVERY condition and scope against candidate query/details/progress/coverage. Only an independently valid structurally identical plan may proceed; changed plan, unsupported, ambiguity, failure or deadline means no data query. The verifier is additional evidence, **not proof of universal comprehension**; real raw false positives are preserved in synthetic evidence.
5. Read one fresh `readCurrentDashboardExportView(client)` after verification, retaining existing paired-source/direct/canonical revision and availability guards. Execute over complete effective `buildReportRows` (not a prompt sample/pool). Count before pagination; render deterministic rows/amounts/counts. No resulting donor file is sent to either model pass.
6. Knowledge/help is separate, approved-guidance retrieval with user-only intent, never old assistant record facts. No live data query on this path. Missing/invalid plan is described as failure to validate a query, not denied dashboard permission.

Two existing-provider calls add latency to data questions. Planning/review share40s within a50s service deadline (route60s), reserving10s for the one fresh read. No retries or weaker fallback. Read/provider timeout returns an explicit safe failure; auth is still rechecked before facts leave the route.

## Supported contract and limitations

- query/details; full file or selected record; output count/rows/both.
- Fields: CPTID/name/status, effective primary/secondary/assigned-either/review, giving-capacity text/lower-bound, lifetime/largest giving, city/kind/last gift date, substantive notes, record campaign pledge face/cash received.
- Typed eq/contains; numeric gt/gte/lt/lte; known/unknown; AND of up to4 AND/OR groups,12filters total,10fields,2sorts,25rows,offset0..10000. Details require selected record or exact name/CPTID; duplicate names clarify.
- Unsupported: contact/consent/opt-in/custom attributes, personal net worth, Campaign Ask, arbitrary formulas/SQL/actions. A compound request with any unsupported condition must not be broadened.
- General followups reconstruct USER intent only and re-read current data. Ten-message bound applies. Unreconstructable pronouns/ordinals/visible-table filters clarify; no current tab/dropdown/search state is supplied.
- Generic next-page requests clarify. Copy the exact numeric offset printed in the previous answer; text-budgeted output may show fewer than25rows. Current reads may change between pages.
- Notes filtering is an explicitly requested quoted literal notes-text search in the latest turn, not inferred donor affinity or verified email consent. Restate the quoted search on an ambiguous followup. Displayed notes remain saved substantive text, not a model assessment.
- Full count, shown count, actual next offset, filter criteria, source date, unknown capacity and truncation are explicit. Complete response budget7800characters, no row splitting. Date sort/equality uses additive `reportDateKey` wrapping existing report US/ISO normalization/calendar validation; invalids are unknown/null-last. No Report Builder behavior change.

## Authoritative data/calculation owners

Full effective rows preserve staff-added/campaign-only records, canonical/manual precedence, explicit assignment/contact clears, merge/delete identity and substantive-note owner. Empty wealth:capacity override intentionally reverts to source per existing buildOverlay; canonical source blank stays unknown after retired overlays. No source-only pool union/double-counting.

Capacity uses conservative current range lower bound after stripping only an explicit one-letter DonorSearch code before the existing parser. No midpoint, numeric capMin fallback, personal wealth/ask/giving substitution or separate PIR-reference value. JAG source trace: raw_donorsearch_results.Wealth_Based_Capacity -> buildJag.person.capacity/record DS -> full index.capacity, then current overlay precedence. Existing unrelated Report Builder coded-band and High Wealth suffix/capmin discrepancies remain unchanged.

Financial totals use employee `campaignByLevel`, exactly the Campaign Progress owner used by Campaign Gifts: larger donor gifts/pledges, cash separately, outstanding unreceived portion, pledge face separately. Same donor100received/400pledge =400secured/100received/300outstanding. Canonical cents/legacy arithmetic retained; **not Launch cash-plus-outstanding semantics**. No generic model financial arithmetic. Whole-campaign progress and GC2P coverage cannot apply arbitrary status/prospect filters. Coverage uses each existing client seating owner and saved/default goal, not unsaved sliders.

## Preview configuration and sign-in

Branch-scoped approved values only:

```
ENGAGE_EMPLOYEE_ASSIST_URL=https://<paired-approved-preview>/api/employee-cat-assist
ENGAGE_SOURCE_IMPORT_URL=https://engage.catapultfr.com/api/source-import
PVAS_SQL_EXISTING_RECORDS_ENABLED=1
```

AI URL allowlist HTTPS engage.catapultfr.com or catapult-calling-*.vercel.app with exact path/no credentials/query/hash. Reuse existing service secret/OIDC/portal settings. Preview ready-view namespace matches production read owners; canPublish stays production-only. Never refresh/prewarm/invalidate/publish data or put bypass credentials in URLs. Website retains Vercel protection plus normal per-dashboard Unlock. Backend preview service bearer remains mandatory. No production configuration/merge without separate approval.

## Knowledge and proof

Approved icon, cleaned24topic guidance, redacted public website corpus and retrieval copied selectively from Launch; no raw internal SharePoint/transcript corpus, tenant store or unfinished ACL import. Keep future knowledge parity separately reviewed.

Focused commands:

```
node scripts/test-dashboard-cat.cjs
node scripts/test-dashboard-cat-semantic.cjs
node scripts/test-dashboard-cat-planner.cjs
node scripts/test-dashboard-cat-capacity.cjs
node scripts/test-dashboard-cat-assignments.cjs
npx tsc --noEmit
```

The last two retain legacy pure-helper/owner regressions, not live regex dispatch. New semantic tests cover actual all-six route/currentRecordProjection/report owner composition, fresh reads, >6000rows, date/bounds/nulls, duplicate names, assignments, money/coverage, auth, verifier disagreement/refusal/deadlines and execution fences. Captured genuine-provider fixture is synthetic and retains raw failures separately from product guard/verifier outcomes. No live donor fixtures.

Existing export-authority/prospect-export-notes/portfolio owner suites cover freshness/paired-source fences and substantive notes. Original synthetic UI/actual CRM row-selection proofs remain supplementary, not hosted acceptance. Parent independently verifies real controls/authorized read parity before a release recommendation. ESLint9 lacks repository flat config; no unrelated lint migration or broad repeat suite/build is claimed.
