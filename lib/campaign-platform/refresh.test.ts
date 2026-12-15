import test from "node:test";
import assert from "node:assert/strict";
import { reviewRefresh } from "./refresh";
import { withIdentities } from "./identity";
import { applyEdit, applyNotes, addGift, addPerson, tenantToDonors } from "./adapter";
import { autoMap, buildGifts, GIFT_FIELDS, readTable, type TenantRecord } from "./tenant";

const header = "Prospect ID,Addressee / full name,Home city,Campaign gift or pledge amount,Gift or pledge";
const file = (...rows: string[]) => { const t = readTable([header, ...rows].join("\n")); return { ...t, map: autoMap(t.headers, GIFT_FIELDS) }; };
function campaign(...rows: string[]): TenantRecord {
  const f = file(...rows), g = buildGifts(f.rows, f.map);
  return { id: "stable-campaign", name: "Fictional Org", goal: 1e6, createdAt: "original", ...g, prospects: [], info: { mission: "Keep our mission" } as TenantRecord["info"] };
}
function refresh(t: TenantRecord, rows: string[], names = false) {
  const f = file(...rows); return reviewRefresh(t, f.rows, f.map, names);
}
test("ID refresh preserves campaign/manual work, remaps renamed gifts and does not erase absent people", () => {
  let t = campaign("A,Ann,Town,100,Gift", "B,Bo,City,200,Pledge");
  t = applyEdit(t, 100001, { solicitor: "Pat", solicitor2: "Sam", ask: 777, stage: "Cultivation" });
  t = applyNotes(t, 100001, [{ id: "note", cptid: 100001, note: "Keep this", kind: "Call", date: "2026-01-01", by: "Staff", at: "" }]);
  t = addGift(t, "Ann", 12, "gift", null);
  t = addPerson(t, "Cy", { ask: 222, solicitor: "Sam" });
  const before = JSON.stringify(t);
  const r = refresh(t, ["D,Dee,New,40,Gift", "A,Ann Renamed,Newtown,999,Gift"]);
  assert.equal(JSON.stringify(t), before, "review never mutates input");
  assert.deepEqual([r.matched, r.added, r.retained, r.protectedGifts, r.renamed], [1, 1, 2, 1, 1]);
  assert.deepEqual([r.campaign.id, r.campaign.name, r.campaign.goal, r.campaign.createdAt, r.campaign.info], [t.id, t.name, t.goal, t.createdAt, t.info]);
  const donors = tenantToDonors(r.campaign);
  assert.deepEqual(donors.map((d) => [d.cptid, d.name]), [[100001, "Ann Renamed"], [100002, "Bo"], [100003, "Cy"], [100004, "Dee"]]);
  assert.deepEqual([donors[0].solicitor, donors[0].solicitor2, donors[0].ask, donors[0].stage], ["Pat", "Sam", 777, "Cultivation"]);
  assert.equal(donors[0].notes[0].note, "Keep this");
  assert.equal(donors[0].pledge?.amount, 112);
  assert.ok(r.campaign.gifts.filter((g) => g.donor === "Ann Renamed").length === 2);
  assert.equal(r.campaign.constituents![0].profile?.city, "Newtown");
  assert.deepEqual(tenantToDonors(JSON.parse(JSON.stringify(r.campaign))), donors);
});
test("tracked imported gifts replace, absent gifts stay, repeated refresh is idempotent", () => {
  const t = campaign("A,Ann,Town,100,Gift", "B,Bo,City,200,Pledge");
  const r = refresh(t, ["A,Ann New,Town,300,Pledge", "C,Cy,,25,Gift"]);
  assert.deepEqual(r.campaign.gifts.map((g) => [g.donor, g.amount]), [["Bo", 200], ["Ann New", 300], ["Cy", 25]]);
  assert.deepEqual(refresh(r.campaign, ["C,Cy,,25,Gift", "A,Ann New,Town,300,Pledge"]).campaign, r.campaign);
  assert.equal(refresh(r.campaign, ["A,Ann New,Town,,Gift"]).campaign.gifts.some((g) => g.donor === "Ann New"), false);
});
test("legacy unknown gift origins are protected, not guessed, including through ID rename", () => {
  const t = campaign("A,Ann,,100,Gift");
  delete t.gifts[0].origin;
  const r = refresh(t, ["A,Ann New,,999,Gift"]);
  assert.equal(r.protectedGifts, 1);
  assert.deepEqual(r.campaign.gifts, [{ donor: "Ann New", amount: 100, kind: "gift", date: null }]);
});
test("name fallback is explicit, adopts ID without moving legacy edit/note keys", () => {
  let t = campaign(",Ann,,100,Gift");
  t = applyEdit(t, 100001, { ask: 42 });
  assert.throws(() => refresh(t, ["A,Ann,,200,Gift"]), /Enable name fallback/);
  const r = refresh(t, ["A,Ann,,200,Gift"], true);
  assert.equal(r.nameMatches, 1);
  assert.equal(r.campaign.constituents![0].profile?.id, "A");
  const renamed = refresh(r.campaign, ["A,New Ann,,300,Gift"]);
  assert.equal(tenantToDonors(renamed.campaign)[0].ask, 42);
});
test("missing incoming ID can match explicitly without discarding saved ID", () => {
  const r = refresh(campaign("A,Ann,,100,Gift"), [",Ann,,150,Gift"], true);
  assert.equal(r.campaign.constituents![0].profile?.id, "A");
});
test("manual ID collision is refused and matching manual people are never overwritten", () => {
  const t = addPerson(campaign("A,Ann,,100,Gift"), "Manual", { city: "Mine" });
  const id = t.constituents![1].profile!.id;
  assert.throws(() => refresh(t, [`${id},Someone Else,,900,Gift`]), /collides with a manually/);
  const r = refresh(t, [`${id},Manual,Wrong,900,Gift`]);
  assert.deepEqual(r.campaign.constituents![1], t.constituents![1]);
  assert.equal(r.campaign.gifts.some((g) => g.donor === "Manual"), false);
});
test("ambiguous/conflicting IDs or names fail closed, including parser-collapsed duplicate IDs", () => {
  const t = campaign("A,Ann,,100,Gift", "B,Bo,,200,Gift");
  for (const rows of [
    ["A,Ann,,200,Gift", "A,Other,,100,Gift"],
    ["C,Ann,,300,Gift"], ["A,Bo,,300,Gift"],
    ["C,Cy,,1,Gift", "D,Cy,,2,Gift"],
    ["C,Good,,1,Gift", "D,Bad,,bad,Gift"],
    ["A,Ann,,-2,Gift"],
  ]) assert.throws(() => refresh(t, rows, true));
  const duplicate = campaign("A,Ann,,1,Gift");
  duplicate.constituents!.push({ name: "Other", state: "", given: 0, profile: { id: "A" } });
  assert.throws(() => refresh(duplicate, ["A,Ann,,2,Gift"]), /duplicate or ambiguous/);
});
test("multiple gift rows for same person are valid, but two incoming identities cannot target one person", () => {
  assert.equal(refresh(campaign("A,Ann,,1,Gift"), ["A,Ann,,2,Gift", "A,Ann,,3,Pledge"]).campaign.gifts.length, 2);
  assert.throws(() => refresh(campaign(",Ann,,1,Gift"), ["A,Ann,,2,Gift", ",Ann,,3,Gift"], true));
});
test("persisted CPTIDs survive reorder/removal; additions and caller edits use IDs not positions", () => {
  let t = withIdentities(campaign("A,Ann,,1,Gift", "B,Bo,,2,Gift", "C,Cy,,3,Gift"));
  t = { ...t, constituents: [t.constituents![2], t.constituents![0]], gifts: t.gifts.filter((g) => g.donor !== "Bo") };
  t = addPerson(t, "Dee", {});
  assert.deepEqual(t.constituents!.map((c) => c.cptid), [100003, 100001, 100004]);
  t = applyEdit(t, 100003, { solicitor: "Cy staff" });
  t = applyNotes(t, 100001, [{ id: "n", cptid: 100001, date: "", note: "Ann note", at: "", kind: "", by: "" }]);
  const d = tenantToDonors(t);
  assert.equal(d[0].solicitor, "Cy staff"); assert.equal(d[1].notes[0].note, "Ann note");
  const r = refresh(t, ["E,New,,5,Gift"]);
  assert.equal(r.campaign.constituents!.at(-1)?.cptid, 100005);
});
test("screening results persist and refresh never fabricates or calls screening", () => {
  const t = campaign("A,Ann,,1,Gift");
  t.constituents![0].ds = { rating: "B", capacity: 250000, source: "donorsearch", confidence: "high" };
  const r = refresh(t, ["A,Ann New,,2,Gift", "B,Bo,,3,Gift"]);
  assert.deepEqual(r.campaign.constituents![0].ds, t.constituents![0].ds);
  assert.equal(r.campaign.constituents![1].ds, undefined);
});
test("a constituent-only file preserves campaign gifts, optional facts and solicitation exclusions", () => {
  const t = campaign("A,Ann,Town,100,Gift");
  t.constituents![0].state = "NJ"; t.constituents![0].lifetime = 900;
  t.constituents![0].excluded = "Do not solicit";
  const f = readTable("Prospect ID,Addressee / full name\nA,Ann New");
  const r = reviewRefresh(t, f.rows, autoMap(f.headers, GIFT_FIELDS));
  assert.equal(r.giftsProvided, false);
  assert.equal(r.campaign.gifts[0].amount, 100);
  assert.equal(r.campaign.gifts[0].donor, "Ann New");
  assert.deepEqual([r.campaign.constituents![0].state, r.campaign.constituents![0].lifetime, r.campaign.constituents![0].excluded], ["NJ", 900, "Do not solicit"]);
});
test("deleting the highest/all persisted IDs never makes the allocator reuse them", () => {
  const t = withIdentities(campaign("A,Ann,,1,Gift", "B,Bo,,2,Gift", "C,Cy,,3,Gift"));
  const removed = { ...t, constituents: [], gifts: [] };
  assert.equal(addPerson(removed, "New manual", {}).constituents![0].cptid, 100004);
  assert.equal(refresh(removed, ["D,New imported,,4,Gift"]).campaign.constituents![0].cptid, 100004);
});
test("generated overlay keys cannot shadow a legacy source ID or overwrite manual work", () => {
  let t = campaign("cptid:100003,Ann,,1,Gift", "manual-100003,Bo,,2,Gift");
  t = applyEdit(t, 100001, { solicitor: "Ann staff" });
  const manual = addPerson(t, "Cy", { solicitor: "Cy staff" });
  assert.equal(tenantToDonors(manual)[0].solicitor, "Ann staff");
  assert.equal(tenantToDonors(manual)[2].solicitor, "Cy staff");
  assert.notEqual(manual.constituents![2].profile?.id, "manual-100003");
  const imported = refresh(t, ["C,Cy,,3,Gift"]).campaign;
  assert.notEqual(imported.constituents![2].recordKey, "cptid:100003");
  assert.equal(tenantToDonors(imported)[0].solicitor, "Ann staff");
});
