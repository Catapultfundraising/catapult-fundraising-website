import { test } from "node:test";
import assert from "node:assert/strict";
import { MemoryStore } from "./store";
import { accessStatus } from "./access-model";
import { EngageStore } from "./engage-store";
import type { TenantRecord } from "./tenant";

// Fake Engage that mirrors the real endpoint's contract (action in, tenant-scoped rows out).
function fakeEngage() {
  const memory=new MemoryStore(); const accts = new Map<string, string>();
  process.env.PORTAL_WRITE_SECRET = "z".repeat(32);
  globalThis.fetch = (async (_u: string, init: RequestInit) => {
    const b = JSON.parse(String(init.body)); let out: unknown = { error: "bad" }; let status = 400;
    if ((init.headers as Record<string, string>).authorization !== `Bearer ${"z".repeat(32)}`) return new Response("{}", { status: 401 });
    if (b.action === "createAccount") { await memory.createAccount(b.email,b.password,b.tenantId); accts.set(b.email, b.tenantId); out = { ok: true }; status = 200; }
    if (b.action === "verify") { out = { session: accts.has(b.email) ? { email: b.email, tenantId: accts.get(b.email) } : null }; status = 200; }
    if(b.action==="campaignAccess"){try{out=await memory.access(b.actor,b.command);status=200;}catch(e){status=accessStatus(e);out={error:(e as Error).message};}}
    return new Response(JSON.stringify(out), { status });
  }) as typeof fetch;
}
const rec = (id: string): TenantRecord => ({ id, name: "Org", goal: 1e6, createdAt: "", gifts: [{ donor: "A", amount: 5, kind: "gift", date: null }], prospects: [], constituents: [{ name: "A", state: "NV", given: 5, ds: { rating: "B", capacity: 9, source: "sample", confidence: "high" } }] });

test("save then sign out and back in returns the same campaign, and only that tenant's", async () => {
  fakeEngage(); const s = new EngageStore();
  await s.createAccount("a@x.invalid", "long-enough-pw1", "t-aaa"); await s.createAccount("b@x.invalid", "long-enough-pw2", "t-bbb");
  const a1 = (await s.verify("a@x.invalid", "x"))!; await s.saveCampaign(a1, rec("c1"));
  const again = (await s.verify("a@x.invalid", "x"))!; // a fresh session after sign-in
  const got = await s.listCampaigns(again);
  assert.equal(got.length, 1); const {access,...body}=got[0];assert.equal(access?.role,"administrator");assert.deepEqual(body,rec("c1"));
  assert.equal((await s.listCampaigns((await s.verify("b@x.invalid", "x"))!)).length, 0);
});

test("reviewed refresh identities, overlays and gift provenance survive Engage JSON save/reload", async () => {
  const { reviewRefresh } = await import("./refresh");
  const { applyEdit, tenantToDonors } = await import("./adapter");
  const { readTable, autoMap, GIFT_FIELDS } = await import("./tenant");
  fakeEngage(); const store = new EngageStore();
  await store.createAccount("refresh@example.invalid", "fictional-password", "refresh-only");
  const session = (await store.verify("refresh@example.invalid", "x"))!;
  const base = applyEdit(rec("same-campaign"), 100001, { solicitor: "Keep", ask: 55 });
  const f = readTable("Prospect ID,Addressee / full name,Campaign gift or pledge amount\nA,A New,90\nB,B New,20");
  base.constituents![0].profile = { id: "A" };
  const merged = reviewRefresh(base, f.rows, autoMap(f.headers, GIFT_FIELDS)).campaign;
  await store.saveCampaign(session, merged);
  const loaded = (await store.listCampaigns(session))[0];
  const {access,...body}=loaded;assert.equal(access?.role,"administrator");assert.deepEqual(body,JSON.parse(JSON.stringify(merged)));
  assert.deepEqual(tenantToDonors(loaded), tenantToDonors(merged));
  assert.equal(loaded.id, "same-campaign");
  assert.equal(loaded.nextCptid, 100003);
  assert.equal(loaded.gifts.find((g) => g.donor === "B New")?.origin, "import");
  assert.equal(tenantToDonors(loaded)[0].solicitor, "Keep");
});
