import { test } from "node:test";
import assert from "node:assert/strict";
import { GIFT_FIELDS, SPEC_HEADERS, autoMap, buildGifts, readTable, type TenantRecord } from "./tenant";
import { enrichTenant, sampleProvider } from "./enrich";
import { tenantToDonors, applyEdit, applyNotes, addPerson, addGift, CPTID_BASE } from "./adapter";
import { runReport, DEFAULT_SETUP } from "@/lib/demo-dashboard/logic";
import { campaignTotals } from "@/lib/demo-dashboard/data";
import { sheetRows } from "@/lib/demo-dashboard/export";

const lab = (k: string) => GIFT_FIELDS.find((f) => f.key === k)!.label;
async function make(names: string[], gift: Record<string, string> = {}): Promise<TenantRecord> {
  const q = (v: string) => `"${v}"`;
  const rows = names.map((n) => SPEC_HEADERS.map((h) => q(h === lab("fullName") ? n : h === lab("amount") ? gift[n] ?? "" : h === lab("lifetime") ? "1000" : "")).join(","));
  const t = readTable([SPEC_HEADERS.map(q).join(","), ...rows].join("\n"));
  const b = buildGifts(t.rows, autoMap(t.headers, GIFT_FIELDS));
  return enrichTenant({ id: "c", name: "Org", goal: 1_000_000, createdAt: "", gifts: b.gifts, prospects: [], constituents: b.constituents }, sampleProvider);
}

test("adapter: donors, committed gifts, ratings, asks come from the tenant record only", async () => {
  const t = await make(["Ann Example", "Bo Example"], { "Ann Example": "50000" });
  const d = tenantToDonors(t);
  assert.equal(d.length, 2); assert.equal(d[0].cptid, CPTID_BASE);
  assert.equal(campaignTotals(d, t.goal).committed, 50000);
  assert.ok(d[1].ask > 0 && !d[1].pledge, "uncommitted person gets a capacity-based ask");
});
test("edits, notes, additions persist in the record; primary AND secondary solicitor; manual wins", async () => {
  let t = await make(["Ann Example", "Bo Example"]);
  t = applyEdit(t, CPTID_BASE + 1, { solicitor: "Pat", solicitor2: "Sam", ask: 77000, stage: "Cultivation" });
  t = applyNotes(t, CPTID_BASE + 1, [{ id: "n1", cptid: CPTID_BASE + 1, date: "2026-11-01", kind: "Call", note: "Spoke Friday", by: "You", at: "x" }]);
  t = addPerson(t, "Cy Manual", { ask: 5000, solicitor: "Sam" });
  t = addGift(t, "Bo Example", 1200, "pledge", "2026-11-02");
  const d = tenantToDonors(t);
  const bo = d[1];
  assert.deepEqual([bo.solicitor, bo.solicitor2, bo.ask, bo.stage], ["Pat", "Sam", 77000, "Cultivation"]);
  assert.equal(bo.notes[0].note, "Spoke Friday"); assert.equal(bo.pledge?.amount, 1200);
  assert.equal(d.length, 3); assert.equal(d[2].name, "Cy Manual");
  // portfolio filter matches either primary or secondary
  assert.deepEqual(runReport({ ...DEFAULT_SETUP, status: "all", solicitor: "Sam" }, d).map((x) => x.name).sort(), ["Bo Example", "Cy Manual"]);
  // JSON round trip (what the store saves) keeps everything
  assert.deepEqual(tenantToDonors(JSON.parse(JSON.stringify(t))), d);
});
test("two tenants never mix, and client export has no sample watermark", async () => {
  const a = await make(["Ann Example"]); const b = await make(["Zed Other"]);
  assert.ok(!tenantToDonors(applyEdit(a, CPTID_BASE, { solicitor: "A-only" })).some((x) => x.name === "Zed Other"));
  assert.equal(tenantToDonors(b)[0].solicitor, "");
  const rows = sheetRows({ brand: { org: "Org", mark: "" }, title: "T", cols: [{ label: "X" }], rows: [[1]] });
  assert.ok(!JSON.stringify(rows).includes("SAMPLE") && !JSON.stringify(rows).includes("fictional"));
});
