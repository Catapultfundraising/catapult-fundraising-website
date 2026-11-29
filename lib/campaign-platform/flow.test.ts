import { test } from "node:test";
import assert from "node:assert/strict";
import { GIFT_FIELDS, SPEC_HEADERS, autoMap, buildDashboard, buildGifts, readTable, prospectsOf, type TenantRecord } from "./tenant";
import { enrichTenant, sampleProvider } from "./enrich";
import { MemoryStore } from "./store";

const col = (h: string) => SPEC_HEADERS.indexOf(h);
function csv(rows: Record<string, string>[]) {
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return [SPEC_HEADERS.map(q).join(","), ...rows.map((r) => SPEC_HEADERS.map((h) => q(r[h] ?? "")).join(","))].join("\n");
}
const label = (k: string) => GIFT_FIELDS.find((f) => f.key === k)!.label;

test("fictitious constituent file -> ranked prospects -> dashboard -> save -> reload, two accounts isolated", async () => {
  const rows = [
    { [label("fullName")]: "Alpha Example", [label("amount")]: "25000", [label("state")]: "NV" },
    { [label("fullName")]: "Bravo Example", [label("state")]: "NV" },
    { [label("fullName")]: "Charlie Example", [label("state")]: "CA" },
    { [label("fullName")]: "Delta Deceased", [label("deceased")]: "Yes" },
    { [label("fullName")]: "Echo Nosolicit", [label("dnc")]: "Do Not Solicit" },
  ];
  const t0 = readTable(csv(rows));
  const m = autoMap(t0.headers, GIFT_FIELDS);
  const b = buildGifts(t0.rows, m);
  assert.equal(b.problems.length, 0); assert.equal(b.constituents.length, 5);
  let rec: TenantRecord = { id: "c1", name: "Test", goal: 1_000_000, createdAt: "", gifts: b.gifts, prospects: [], constituents: b.constituents };
  let searched = 0;
  rec = await enrichTenant(rec, async (c) => { searched++; return sampleProvider(c); });
  assert.equal(searched, 3, "deceased and do-not-solicit are never searched");
  const names = prospectsOf(rec).map((p) => p.name);
  assert.ok(!names.includes("Delta Deceased") && !names.includes("Echo Nosolicit") && names.includes("Alpha Example"));
  const d = buildDashboard(rec); assert.equal(d.raised, 25000); assert.ok(d.seats.length + d.unseated.length >= 1);

  const store = new MemoryStore();
  await store.createAccount("a@x.invalid", "long-enough-pw1", "t-aaa"); await store.createAccount("b@x.invalid", "long-enough-pw2", "t-bbb");
  const A = (await store.verify("a@x.invalid", "long-enough-pw1"))!, B = (await store.verify("b@x.invalid", "long-enough-pw2"))!;
  await store.saveCampaign(A, rec);
  const back = (await store.listCampaigns((await store.verify("a@x.invalid", "long-enough-pw1"))!))[0];
  assert.deepEqual(buildDashboard(back), d);
  assert.equal((await store.listCampaigns(B)).length, 0);
  await assert.rejects(store.getCampaign(B, "c1"),(e:unknown)=>(e as {code:string}).code==="not-found");
});
