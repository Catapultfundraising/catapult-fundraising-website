import { test } from "node:test";
import assert from "node:assert/strict";
import type { TenantRecord } from "./tenant";
import { addPerson, applyEdit } from "./adapter";
import { amendRecordQuery, describeRecordQuery, executeRecordQuery, parseRecordQuery, validateRecordQueryPlan, type RecordQueryPlan } from "./record-query";

const now = new Date("2026-07-01T00:01:00Z");
function plan(q: string, date = now): RecordQueryPlan {
  const p = parseRecordQuery(q, date);
  assert.ok(p && "version" in p, JSON.stringify(p));
  return p;
}
function refuses(q: string) {
  const p = parseRecordQuery(q, now);
  assert.ok(p && "clarification" in p, q);
}
function tenant(): TenantRecord {
  return { id: "synthetic", name: "Fictional", goal: 1e6, createdAt: "", prospects: [], gifts: [
    { donor: "Ada Example", kind: "gift", amount: 125, date: "2025-02-28" },
    { donor: "Ada Example", kind: "gift", amount: -25, date: "2025-12-31" },
    { donor: "Ada Example", kind: "pledge", amount: 9000, date: "2025-01-01" },
    { donor: "Bo Example", kind: "gift", amount: 200, date: "2025-02-29" },
    { donor: "Bo Example", kind: "gift", amount: 300, date: null },
    { donor: "Cy Manual", kind: "gift", amount: 200, date: "2026-01-01" },
  ], constituents: [
    { cptid: 100021, recordKey: "a", name: "Ada Example", state: "NV", given: 99999, lifetime: 1000000,
      annualGiving: [{ fiscalYear: "2025", amount: 100, column: "FY2025", raw: "100" }],
      ds: { source: "donorsearch", confidence: "high", capacity: 100000, rating: "A" } },
    { cptid: 100005, recordKey: "b", name: "Bo Example", state: "CA", given: 0, excluded: "Not eligible",
      ds: { source: "sample", confidence: "high", capacity: 999999, rating: "A" } },
    { cptid: 100100, recordKey: "c", name: "Cy Manual", state: "CA", identityOverrides: { state: "NV" }, given: 0, manual: true,
      annualGiving: [{ fiscalYear: "2025", amount: -50, column: "FY2025", raw: "-50" }],
      ds: { source: "donorsearch", confidence: "review", capacity: 200000, rating: "A" } },
  ], edits: { a: { solicitor: "Pat", ask: 12000 }, b: { solicitor2: "Pat", stage: "Declined" } } };
}
test("strict grammar consumes all conditions, preserving advice", () => {
  for (const q of ["How should we approach our donors?", "How should we thank our donors?", "What should our annual giving strategy be?", "Draft a donor letter", "What is a capacity rating?", "How can I improve annual giving?",
    "How can we show campaign progress to our board?", "How do we show donors the cash received without overstating pledges?", "How about writing a thank-you letter to our donors?"]) assert.equal(parseRecordQuery(q, now), null);
  for (const q of ["How many donors with capacity over $100k excluding retirees?", "How many donors in NV or CA?", "How many donors with capacity $100k?", "Who gave more than $100 in 2025?", "How many donors gave more than $100 last year?", "How many donors in Nevada?", "List the best donors", "How many donors with unknownfield at least $1?", "Who gave more than $100 in last fiscal year?", "List donors who gave in FY 2025", "List them except retirees"]) refuses(q);
  assert.equal(plan("How many donors in NV with capacity at least $100k?").filters[0].value, "NV");
  assert.equal(plan("How many records in NV with capacity at least $100,000?").threshold, 100000);
  assert.equal(plan('How many records assigned to "Pat and Sam" with capacity at least $100k?').filters[0].value, "Pat and Sam");
  assert.equal(plan("Who gave more than $100 in FY 2025?").metric, "fiscalGiving");
});
test("strict serialized plan rejects unknown fields, coerced scalars and invalid combinations", () => {
  const p = plan("How many records in NV?");
  assert.deepEqual(validateRecordQueryPlan(JSON.parse(JSON.stringify(p))), p);
  for (const x of [{...p, mode:["count"]}, {...p, filters:[{field:"state",value:["NV"]}]},
    {...p, bogus:true}, {...p, op:"gte",threshold:1}, {...p,filters:[{field:"state",value:"NV"},{field:"state",value:"NV"}]},
    {...p, filters:[{field:"name",value:"line\nbreak"}]}, {...p,filters:[{field:"cptid",value:"0100021"}]},
    {...p, metric:"calendarCash",mode:"total",period:{basis:"calendar",start:"2025-02-29",end:"2026-01-01"}},
    {...p, metric:"calendarCash",mode:"total",period:{basis:"calendar",start:["2025-01-01"],end:"2026-01-01"}}]) assert.equal(validateRecordQueryPlan(x), null);
  const cloned = validateRecordQueryPlan(p)!; cloned.filters[0].value = "CA"; assert.equal(p.filters[0].value,"NV");
});
test("complete effective set includes excluded, declined, manual and stable reordered IDs", () => {
  let t = tenant();
  assert.match(executeRecordQuery(t,plan("How many records?")), /^3 records match/);
  assert.match(executeRecordQuery(t,plan('How many records assigned to "Pat"?')), /^2 records match/);
  assert.match(executeRecordQuery(t,plan("How many records stage Declined and excluded?")), /^1 record matches/);
  assert.match(executeRecordQuery(t,plan("How many records in NV?")), /^2 records match/);
  t = applyEdit(t, 100100, { solicitor2:"Pat", stage:"Cultivation", ask:9000 });
  assert.match(executeRecordQuery(t,plan('How many records assigned to "Pat"?')), /^3 records match/);
  assert.match(executeRecordQuery(t,plan("List records stage Cultivation and with ask at least $9000?")), /ID 100100/);
  t = addPerson(t,"Dee Added",{solicitor:"Pat",ask:500});
  assert.match(executeRecordQuery(t,plan("How many records?")), /^4 records match/);
  const listing = executeRecordQuery({...t,constituents:t.constituents!.slice().reverse()},plan("List records"));
  assert.ok(listing.indexOf("ID 100005") < listing.indexOf("ID 100021"));
  assert.match(executeRecordQuery(null,plan("Count records")), /Open a saved campaign/);
  assert.match(executeRecordQuery({...t,constituents:[],gifts:[]},plan("Count records")), /^0 records match/);
});
test("capacity excludes sample, unreviewed and missing, preserves gt/gte", () => {
  const t=tenant();
  assert.match(executeRecordQuery(t,plan("How many donors with capacity at least $100k?")), /^1 known record matches/);
  assert.match(executeRecordQuery(t,plan("How many donors with capacity more than $100k?")), /^0 known records match/);
  assert.match(executeRecordQuery(t,plan("Count records with capacity at least $1")), /2 of 3.*missing or unusable/);
  assert.match(executeRecordQuery(t,plan("Count records in FL with capacity at least $1")), /^0 records match/);
});
test("fiscal annual history is explicit and signed, never lifetime or dated cash", () => {
  const t=tenant();
  assert.match(executeRecordQuery(t,plan("Who gave at least $100 in FY 2025?")), /^1 known record matches/);
  assert.match(executeRecordQuery(t,plan("Who gave more than $100 in FY 2025?")), /^0 known records match/);
  assert.match(executeRecordQuery(t,plan("What is the total giving in FY 2025?")), /\$50\.00.*1 of 3.*missing.*not calendar cash/);
  assert.match(executeRecordQuery(t,plan("Count donors gave less than $0 in FY 2025")), /^1 known record matches/);
  const dup=tenant();dup.constituents![0].annualGiving!.push({...dup.constituents![0].annualGiving![0]});
  assert.match(executeRecordQuery(dup,plan("What is the total giving in FY 2025")), /2 of 3.*missing/);
  refuses("What is the total cash in FY 2025");
  refuses("Count donors cash received over $1 in FY 2025");
});
test("calendar cash uses only valid days, signed cash adjustments and boundaries", () => {
  const t=tenant();
  const answer=executeRecordQuery(t,plan("What is the total cash in calendar year 2025?"));
  assert.match(answer,/\$100\.00/);assert.match(answer,/2 cash rows have missing or invalid dates/);
  assert.match(executeRecordQuery(t,plan("Count donors gave more than $100 in calendar year 2025")), /^0 known records match/);
  assert.match(executeRecordQuery(t,plan("Count donors gave at least $100 in calendar year 2025")), /^1 known record matches/);
  assert.deepEqual(plan("What is the total cash in last calendar year",new Date("2026-01-01T00:00:00Z")).period,{basis:"calendar",start:"2024-01-01",end:"2025-01-01"});
  assert.deepEqual(plan("What is the total cash in last calendar year",new Date("2026-01-01T08:00:00Z")).period,{basis:"calendar",start:"2025-01-01",end:"2026-01-01"});
  assert.deepEqual(plan("What is the total cash in last 2 days",new Date("2026-01-01T08:00:00Z")).period,{basis:"calendar",start:"2025-12-31",end:"2026-01-02"});
  const duplicate=tenant();duplicate.constituents![1].name="Ada Example";
  assert.match(executeRecordQuery(duplicate,plan("What is the total cash in calendar year 2025")),/duplicate donor names/);
  const cents=tenant(); cents.gifts=[
    {donor:"Ada Example",kind:"gift",amount:0.1,date:"2025-01-01"},
    {donor:"Ada Example",kind:"gift",amount:0.2,date:"2025-01-01"},
    {donor:"Ada Example",kind:"gift",amount:-0.1,date:"2025-01-01"},
  ];
  assert.match(executeRecordQuery(cents,plan("Count donors gave exactly $0.20 in calendar year 2025")),/^1 record matches/);
});
test("last fiscal year requires explicit boundary and ending-year convention", () => {
  const q="What is the total giving in last fiscal year with fiscal year starting 07-01 and labeled by ending year";
  assert.deepEqual(plan(q,new Date("2026-06-30T23:59:59Z")).period,{basis:"fiscal",year:2025});
  assert.deepEqual(plan(q,new Date("2026-07-01T00:00:00Z")).period,{basis:"fiscal",year:2025});
  assert.deepEqual(plan(q,new Date("2026-07-01T07:00:00Z")).period,{basis:"fiscal",year:2026});
  refuses("What is the total giving in last fiscal year with fiscal year starting 02-30 and labeled by ending year");
  assert.ok("clarification" in parseRecordQuery(q,new Date(NaN))!);
});
test("bounded output never bounds counting, complete-set updates remain fresh", () => {
  const t=tenant();t.gifts=[];t.constituents=Array.from({length:75},(_,i)=>({name:`Person ${i}`,state:"NV",given:0,cptid:100001+i,recordKey:`r${i}`}));
  assert.match(executeRecordQuery(t,plan("Count records in NV")), /^75 records match/);
  assert.match(executeRecordQuery(t,plan("List records in NV")), /Showing 50 of 75/);
  t.constituents.pop();
  assert.match(executeRecordQuery(t,plan("Count records in NV")), /^74 records match/);
  t.constituents[1].recordKey=t.constituents[0].recordKey;
  assert.match(executeRecordQuery(t,plan("Count records")),/share an edit identity/);
});
test("amendments fully consume supported short forms; preview carries exact filters", () => {
  const p=plan("How many donors in NV with capacity more than $100k");
  const amended=amendRecordQuery(p,"list them")!;
  assert.equal(amended.mode,"list"); assert.equal(amended.op,"gt");
  assert.equal(amendRecordQuery(p,"at least $100k")!.op,"gte");
  assert.equal(amendRecordQuery(p,"only in CA")!.filters[0].value,"CA");
  for (const q of ["list them excluding retirees","only in CA or NV","ask at least $2","giving more than $1"]) assert.equal(amendRecordQuery(p,q),null);
  assert.match(describeRecordQuery(p),/state is NV.*capacity more than \$100,000/);
});
