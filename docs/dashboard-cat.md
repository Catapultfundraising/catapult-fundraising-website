# Employee CAT — review-only integration

This branch adds the approved CAT cat icon and Launch-style drawer to JAG, CSNF,
PVAS, WCBHC, BAQ and IMAS employee dashboards. It does **not** merge Launch PR214,
Engage PR121, or their authentication/store changes.

## Access and data boundaries

- Six fixed `/api/{client}-data-assistant` POST routes call that dashboard's existing
  `is*DataAuthed` validator, before parsing or reading data, and again before returning.
- Same-origin JSON, streamed 24,000-byte request cap; exact body keys
  `{messages, recordId?}`; 1–10 messages, user/assistant only, 2,000 characters each.
  No browser-supplied client, prompt, facts, SQL, destination or action fields.
- Read owners are extracted unchanged from `reconstructDashboardExport` into
  `readCurrentDashboardExportView`. Original/direct/canonical revision and freshness
  fences, manual overlays, effective assignment/ask rules and substantive-note
  projection are retained. Failed/partial source reads refuse to answer.
- Exact progress bypasses AI and uses `campaignByLevel`, the Campaign Progress
  calculation owner. Secured commitments, received cash and pledge face value are
  labeled separately. This view does not supply a separate outstanding-balance
  figure; CAT says so rather than inventing one.
- Exact gift-chart coverage uses each client's actual GC2P owner, including its
  cutoff levels. It reports prospects *listed*, not gifts secured or cash. This is
  the saved/default campaign goal, not an unsaved goal slider.
- Selected record questions use the current report reconstruction and substantive
  notes. Open the record, supply `CPTID 123`, or search `Find "Full Name"`.
  Portfolio summaries include both effective assignment columns; `Portfolio for
  Full Name` selects a solicitor. Context rows/text are bounded and explicitly partial.
- CAT cannot save records, gifts, notes or assignments. No new write operations,
  database objects, provider accounts, permissions, fixtures, analytics or persistence.
- Chat lives in page memory. Closing preserves it; clearing, denial, client/record
  changes and page exit discard it and abort/fence pending replies.

## Approved existing-provider connection

Paired backend route: `/api/employee-cat-assist` on a fresh Engage branch, not the
Launch store route. Exact service body `{client,system,messages}`; existing
`Authorization: Bearer PORTAL_WRITE_SECRET`. That route calls the existing configured
OpenAI provider with no SQL, action dispatcher, tools or campaign actor.

Website preview needs **branch-scoped only**:

```
ENGAGE_EMPLOYEE_ASSIST_URL=https://<paired-engage-preview>/api/employee-cat-assist
```

Only HTTPS `engage.catapultfr.com` or `catapult-calling-*.vercel.app` is accepted,
with the exact path above and no query/hash/credentials. No direct OpenAI fallback,
new key or provider is added. An unset/unreachable URL produces a clearly labeled
limited-guidance response. A fresh deployment is required after configuration.
Do not configure production or merge either PR without Anthony's separate approval.

Website previews retain existing Vercel SSO protection **and** existing dashboard
sign-in. Engage preview protection was read-only checked as disabled; its service
bearer remains mandatory. Never put bypass/service credentials in a URL or screenshot.

## Knowledge provenance

The approved icon, cleaned 24-topic guidance, redacted public website corpus,
retrieval and prompt rules are selectively copied from Launch branch `a451539`;
no raw internal SharePoint/transcript corpus, tenant data, Launch store or ACL code.
Knowledge loads server-only. This is a snapshot; future knowledge updates should
keep both assistant surfaces in parity, without importing Launch's unfinished work.

## Bounded verification

```
node scripts/test-dashboard-cat.cjs
CAT_QA_MODULES=/tmp/cat-ui/node_modules node scripts/qa-dashboard-cat.cjs
node scripts/test-export-authority.cjs
node scripts/test-prospect-export-notes.cjs
node scripts/test-portfolio.cjs
npx tsc --noEmit
npm run build
```

`qa-dashboard-cat.cjs` needs externally installed Playwright/esbuild and Chromium;
it bundles the actual component with a navigation shim and fictional API responses.
It does not sign in or read a hosted dashboard. Its before/after screenshots are
clearly marked synthetic and are **not proof of hosted client data acceptance**.
No package/lockfile changes are required for QA.

Known repository baseline: `npm run lint` opens first-time interactive ESLint
setup; no global configuration was added. `test-campaign-ledger.cjs` has a stale
expected-payload assertion that excludes the now-required `Prospect notes` column;
the identical assertion fails against exact main `53f8559`. Do not remove notes
or weaken projection to make that stale assertion pass.

## Financial source trace

At main `53f8559`, `components/portal-v2.tsx` CampaignProgress calls
`campaignByLevel(chart, state.gifts)` and displays its secured, received and
pledge-face totals. `components/campaign-gifts.tsx` embeds that same progress
component; `campaign-ledger.ts` owns row tables, not a second secured-total
calculation. This branch exposes `outstandingPledges` additively from the same
credit owner. It does not adopt Launch’s distinct additive outstanding-row
ledger convention. A same-donor $100 received/$400 pledge means $400 secured,
$100 received and $300 outstanding; an overpaid pledge has $0 outstanding.
Canonical values use integer cents and legacy values retain their existing
number arithmetic. Exact current-value follow-ups (including outstanding)
bypass AI through the actual authenticated route.

## Preview ready-view parity (required, read-only)

The production ready-view namespace is configuration-bound. This preview must
match existing production read owners through branch-only values:

```
ENGAGE_SOURCE_IMPORT_URL=https://engage.catapultfr.com/api/source-import
PVAS_SQL_EXISTING_RECORDS_ENABLED=1
```

Without those existing owner-mode values, JAG/CSNF/WCBHC/BAQ select direct-off
instead of direct-on and PVAS selects legacy instead of canonical. The Preview
cannot publish a missing namespace, and correctly shows no snapshot. Existing
global Preview BLOB_STORE_ID (OIDC), service secret and portal URL are reused.
Do not change VERCEL_ENV, call ready-refresh, prewarm, invalidate or enable
publication. canPublish remains production-only; this branch only reads existing
compatible ready views. Both nonsecret parity settings need branch-scoped
approval and one subsequent build.

Intent priority is feature instructions first, then selected-record references,
then whole-campaign current values. For example, Where do I enter a pledge is
feature help; What has this prospect pledged uses selected saved values, not
whole-campaign totals; How should we ask for a pledge remains fundraising advice.

## Selected-record URL-owner regression

CRM row selection uses `useUrlId("rec")` / `writeParam` in
`lib/use-url-state.ts`, which intentionally mutates history without a Next
navigation. CAT subscribes to that owner’s change notification (and popstate),
not Next’s cached search params. Record changes unmount/clear the conversation;
request and response boundaries additionally fence the current URL scope.

`CAT_QA_MODULES=/tmp/cat-ui/node_modules node scripts/qa-dashboard-cat-record-scope.cjs`
bundles the actual JAG CrmProvider, PeopleTable and shared CAT component. Fictional
row clicks assert implicit recordId730, close/switch to731, late-reply rejection,
close-to-campaign scope and direct-link730. It uses no navigation shim, forbids
all non-assistant writes, and intercepts every API read. Its missing-record fixture
exercises the real selection/Close owner, not a synthetic replacement modal.
The older all-six shell QA is supplementary, not this integration regression.
Selected-record note questions containing a financial word keep substantive-note
context instead of returning only pledge face/received columns.

## Exact full-file giving-capacity counts

“How many prospects with giving capacity of $500k plus?” bypasses AI through
`lib/dashboard-cat/capacity.ts`. Common $500,000/$0.5m, at least/plus/or more/>=
forms select an inclusive lower-bound threshold. One threshold only; ranges,
strict comparisons or unsupported extra filters ask for clarification instead
of silently inventing a filter. Ask/lifetime-giving/chart-seat counts are not
interpreted as capacity.

The aggregate calls `readCurrentDashboardExportView` then the existing complete
`buildReportRows` owner, without runReport/top/preview/export/prompt row limits.
That owner applies manual-added and campaign-only records, merge/delete removal,
survivor identity, staff wealth edits, client capacity and matched dashboard
screening precedence. `dashboardCapacityMinimum` supplies a conservative lower bound using
`parseCapacity` after removing only an explicit one-letter DonorSearch band
code with optional hyphen/en/em dash. Unknown or crossing ranges are not guessed. No numeric `capMin` fallback or midpoint.
Plain prospects means all current available file records/all statuses. Explicit
Campaign Prospects or assigned means the effective primary OR secondary solicitor
owner (`isCampaignProspect`), not a screened pool, ask tier or GC2P exclusion.

This is the Report Builder capacity owner: PIR-reference values are explicitly
excluded. Legacy individual WealthSection can separately display a PIR above DS;
that detail-only reference is not a full-file indexed value. PVAS canonical
source normalizer projects current canonical wealthCapacity into the base index;
`canonicalPvasState` retires historical contact/wealth edits and projects current
merge/delete identity. Current canonical blank remains unknown, not resurrected
from a historical overlay. Existing source/revision/freshness guards stay intact.

`node scripts/test-dashboard-cat-capacity.cjs` covers Anthony’s exact wording,
all-six actual route composition, no provider call, boundary amounts
499999/500000/500001, unknown/crossing ranges, manual precedence, canonical
retired overlays and blank, deleted/merged/manual-added/campaign-only records,
all-status versus assigned-only scope, and counts beyond 6000 records.

### Coded screening reconciliation / separate Report Builder defect

The first Report Builder-based correction was incomplete: its anchored capacity
parser rejects source values like `F - $500,000 - $999,999`. CAT now normalizes
that explicit code only, without changing the unrelated Report Builder parser.
The source dashboard's `portal-refresh/common.ts:capmin` extracts the first dollar
digit sequence and ignores M/K suffixes, so simple `$50 M+` can also be absent
from source High Wealth lists despite being a legitimate recorded capacity.
CAT uses the stated unit/range, never that lossy numeric capMin or a pool sum.

Exact JAG provenance is `raw_donorsearch_results.Wealth_Based_Capacity` →
`buildJag.person.capacity` (snapshot) and `DS_KEYS`/record.ds → full index.capacity.
`dsField` does not rewrite capacity; `pirLinks` supplies names/URLs only, never
capacity values. The full effective row applies staff overrides and merged/deleted
identity before CAT parses its text. Thus a capped/stale/source-only High Wealth
subtotal and an old report parser count need not equal the complete effective
answer. Actual synthetic buildJag regressions prove identical CPTID/text in
screened rows and complete index; a manual lower-capacity override wins.

Parent primary JAG observations during review: old Report filter10; current API
index source-coded D3/E26/F22=51 plus10 unprefixed qualifying amounts; separate
High Wealth view52 has a source-row discrepancy. Those are reconciliation inputs,
not independent final CAT acceptance. Report parser and source High Wealth helper
remain unchanged and should be a separately scoped consistency fix if desired.


## Assigned prospect count + named listing and follow-up

The exact combined question “how many prospects have assigned solicitors, who
are they and who is assigned?” bypasses AI and returns count plus prospect name,
primary and secondary solicitor directly. `assignments.ts` uses the complete
`readCurrentDashboardExportView().projection.index` with the same `portfolioModel`
/ `isCampaignProspect` owner as Campaign Prospects/Portfolio: either effective
assignment, each prospect once even with both columns, all statuses, manual
clears/secondary overrides and merge/delete identity retained. No source-only
portfolio, screened pool, Campaign Ask or assistant-generated list supplies facts.

Narrow follow-ups such as “who are the prospects?” resolve only a preceding
USER assignment-list question in validated chat history. Assistant messages,
previous answer names/IDs and browser selected recordId are never facts or filters.
An intervening different user question ends that context; generic “who” without
it does not mean assignments. Every accepted follow-up re-reads the current
authorized client view. Unsupported extra filters ask for clarification rather
than executing arbitrary selection text.

The answer gives full count and actual shown count. At most50 rows and6000 row
characters are displayed (long individual fields shortened), with explicit
truncation and Campaign Prospects → All solicitors / Portfolio → All assigned
prospects controls for the complete selection/download. All three normal-length
rows fit without truncation. There is no provider call or donor-file AI dump.

`node scripts/test-dashboard-cat-assignments.cjs` composes actual
currentRecordProjection and portfolio owners through all six CAT routes, testing
combined question, named rows/both columns, user-only follow-up, fresh source
change, forged assistant/foreign IDs, absent/interrupted context, unique/either
assignments, clear/merge/delete/all statuses, bounded201 rows, source failure,
auth-before-read and post-read recheck. Synthetic fixtures only.
