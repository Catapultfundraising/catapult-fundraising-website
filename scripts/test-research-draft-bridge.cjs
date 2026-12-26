// Actual legacy store + new HTTP handler + concrete Blob transport with synthetic storage.
// No live network, secrets, storage or paid calls. Blob methods are replaced at their import seam.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), Module = require("node:module"), ts = require("typescript");
const { scryptSync } = require("node:crypto");
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (m, f) => {
  m._compile(ts.transpileModule(fs.readFileSync(f, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, f);
};
class BlobNotFoundError extends Error {}
class BlobPreconditionFailedError extends Error {}
const objects = new Map(), trace = [];
let sequence = 0, paused = null, injectedError = null;
let headHook = null, getHook = null, afterCommitError = null;
const LEDGER = "research-draft-api/v1/ledger.json";
const INDEX = "research-profiles/index.json";
function putObject(p, value) {
  const bytes = Buffer.from(typeof value === "string" ? value : JSON.stringify(value));
  objects.set(p, { bytes, etag: `"test-${++sequence}"` });
}
const blob = {
  BlobNotFoundError, BlobPreconditionFailedError,
  async head(p) {
    trace.push(["head", p]);
    const o = objects.get(p); if (!o) throw new BlobNotFoundError();
    const meta = { pathname: p, size: o.bytes.length, etag: o.etag };
    return headHook ? await headHook(p, meta) : meta;
  },
  async get(p, options) {
    trace.push(["get", p]); assert.equal(options.access, "private"); assert.equal(options.useCache, false);
    const o = objects.get(p); if (!o) return null;
    const bytes = getHook ? await getHook(p, Buffer.from(o.bytes)) : Buffer.from(o.bytes);
    return { stream: new Response(bytes).body, blob: { pathname: p, etag: `W/${o.etag}` } };
  },
  async put(p, bytes, options) {
    trace.push(["put", p, { ...options }]);
    if (injectedError) { const e = injectedError; injectedError = null; throw e; }
    if (p === LEDGER && paused && paused.predicate(JSON.parse(bytes))) {
      const hook = paused; paused = null; hook.signal(); await hook.release;
    }
    const old = objects.get(p);
    if (options.ifMatch !== undefined) {
      assert.ok(!options.ifMatch.startsWith("W/"), "must retain canonical HEAD token, not get CDN validator");
      if (!old || options.ifMatch !== old.etag) throw new BlobPreconditionFailedError();
    } else if (old && !options.allowOverwrite) throw new BlobPreconditionFailedError();
    putObject(p, bytes);
    if (afterCommitError) { const e = afterCommitError; afterCommitError = null; throw e; }
    return { pathname: p, etag: objects.get(p).etag };
  },
};
const load = Module._load;
Module._load = function(n, parent, main) {
  if (n === "@vercel/blob") return blob;
  const filename = n.startsWith("@/") ? path.join(process.cwd(), n.slice(2)) : n;
  if (filename.endsWith("/lib/research-auth")) return { isResearchAuthed: async () => true };
  return load.call(this, filename, parent, main);
};
const owner = require("../lib/research-profiles-store.ts");
const saveRoute = require("../app/api/research-profiles/route.ts");
const idRoute = require("../app/api/research-profiles/[id]/route.ts");
const { handle } = require("../lib/research-draft-api/handler.ts");
const { draftBlobStore } = require("../lib/research-draft-api/blob-store.ts");
const { atomicStore, emptyState } = require("../lib/research-draft-api/store.ts");
const { runtimeDependencies } = require("../lib/research-draft-api/runtime.ts");
const legacyId = "00000000-0000-4000-8000-000000000010";
const legacyPath = `research-profiles/data/${legacyId}.json`;
const raw = "fictional-owner-bridge-offline-test-key";
const salt = "03".repeat(16);
const keys = JSON.stringify([{ id: "bridge-test", salt, hash: scryptSync(raw, Buffer.from(salt, "hex"), 32).toString("hex"),
  scopes: ["research:draft:create", "research:draft:update", "research:draft:read"] }]);
function ledger() { return JSON.parse(objects.get(LEDGER).bytes); }
const apiReq = (method, value, headers = {}) => new Request("https://www.catapultfr.com/api/v1/research/drafts/individual", {
  method, headers: { authorization: `Bearer ${raw}`, "content-type": "application/json", ...headers },
  ...(method === "GET" ? {} : { body: JSON.stringify(value) }),
});
const humanReq = value => new Request("https://www.catapultfr.com/api/research-profiles", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(value),
});
async function humanSave(id, data, status = "draft", type) {
  return saveRoute.POST(humanReq({ id, name: data.name, status, type, data }));
}
let count = 0;
async function check(name, fn) { await fn(); count++; console.log(`PASS ${name}`); }
function pauseWrite(predicate) {
  let signal, unblock;
  const reached = new Promise(r => { signal = r; });
  const release = new Promise(r => { unblock = r; });
  paused = { predicate, signal, release };
  return { reached, unblock };
}
async function legacyWhileEnabled(label, degraded = false, kind = "foundation") {
  const beforeLedger = objects.get(LEDGER)?.bytes.toString();
  const beforeIndex = JSON.parse(objects.get(INDEX).bytes);
  const start = trace.length;
  const data = { name: `Legacy ${label}`, projectLeadEmail: "fictional@example.com",
    arbitraryLegacyField: { nested: ["preserved", "line1\\nline2"] } };
  const created = await humanSave(undefined, data, "sent_for_approval", kind);
  assert.equal(created.status, 200);
  const first = (await created.json()).profile;
  assert.equal(first.type, kind); assert.equal(first.status, "sent_for_approval");
  assert.ok(!Object.hasOwn(first, "apiRevision"));
  assert.deepEqual((await owner.getProfile(first.id)).data, data);
  const reopened = await idRoute.GET(new Request("https://www.catapultfr.com/x"),
    { params: Promise.resolve({ id: first.id }) });
  assert.equal(reopened.status, 200);
  assert.deepEqual((await reopened.json()).data.data, data);
  assert.ok(!trace.slice(start).some(t => t[1] === LEDGER), "legacy create/read require no ledger IO");
  const response = await saveRoute.GET(new Request("https://www.catapultfr.com/api/research-profiles"));
  assert.equal(response.status, 200);
  const listing = await response.json();
  assert.ok(listing.profiles.some(e => e.id === first.id));
  if (degraded) assert.equal(listing.apiProfilesUnavailable, true);
  else assert.ok(!listing.apiProfilesUnavailable);
  const edited = { ...data, name: `${data.name} edited`, customFuture: "retained" };
  const editStart = trace.length;
  const updated = await humanSave(first.id, edited, "approved", kind);
  assert.equal(updated.status, 200);
  const second = (await updated.json()).profile;
  assert.equal(second.createdAt, first.createdAt); assert.equal(second.status, "approved");
  assert.ok(!Object.hasOwn(second, "apiRevision"));
  assert.deepEqual((await owner.getProfile(first.id)).data, edited);
  assert.ok(!trace.slice(editStart).some(t => t[1] === LEDGER), "known legacy update/read require no ledger IO");
  const deleted = await idRoute.DELETE(new Request("https://www.catapultfr.com/x", { method: "DELETE" }),
    { params: Promise.resolve({ id: first.id }) });
  assert.equal(deleted.status, 200);
  assert.ok(!trace.slice(editStart).some(t => t[1] === LEDGER), "known legacy delete requires no ledger IO");
  const afterListing = await (await saveRoute.GET(new Request("https://www.catapultfr.com/api/research-profiles"))).json();
  assert.ok(!afterListing.profiles.some(e => e.id === first.id));
  assert.ok(objects.has(`research-profiles/data/${first.id}.json`), "legacy orphan behavior preserved");
  assert.deepEqual(JSON.parse(objects.get(INDEX).bytes), beforeIndex);
  assert.equal(objects.get(LEDGER)?.bytes.toString(), beforeLedger, "legacy actions never mutate the API ledger");
  assert.ok(!trace.slice(start).some(t => t[0] === "put" && t[1] === LEDGER));
}
async function main() {
  delete process.env.RESEARCH_DRAFT_API_ENABLED; delete process.env.RESEARCH_DRAFT_API_KEYS;
  const old = { id: legacyId, name: "Fictional Legacy", status: "draft", type: "individual",
    createdAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z" };
  putObject(INDEX, [old]);
  putObject(legacyPath, { name: old.name, status: old.status, type: old.type, data: { name: old.name, customLegacy: "preserve" }, updatedAt: old.updatedAt });
  await check("FLAG ABSENT actual legacy get/list/save/delete preserve paths, shapes and orphan behavior", async () => {
    assert.equal((await owner.getProfile(legacyId)).data.customLegacy, "preserve");
    assert.deepEqual(await owner.listProfiles(), [old]);
    const saved = await owner.saveProfile({ id: legacyId, name: "Legacy Edited", status: "approved", data: { name: "Legacy Edited", unknownLegacy: "retained" } });
    assert.equal(saved.createdAt, old.createdAt); assert.equal(saved.status, "approved"); assert.ok(!Object.hasOwn(saved, "apiRevision"));
    assert.equal(JSON.parse(objects.get(legacyPath).bytes).data.unknownLegacy, "retained");
    await owner.deleteProfile(legacyId);
    assert.deepEqual(JSON.parse(objects.get(INDEX).bytes), []); assert.ok(objects.has(legacyPath));
    assert.ok(!trace.some(t => t[1] === LEDGER), "zero API ledger IO on flag-absent legacy operations");
    assert.ok(!objects.has(LEDGER));
    const fresh = await owner.saveProfile({ name: "New Legacy Foundation", status: "sent_for_approval", type: "foundation",
      data: { name: "New Legacy Foundation", projectLeadEmail: "fictional@example.com", arbitraryLegacyField: "unchanged" } });
    assert.equal(fresh.type, "foundation"); assert.equal(fresh.status, "sent_for_approval");
    const freshData = JSON.parse(objects.get(`research-profiles/data/${fresh.id}.json`).bytes).data;
    assert.equal(freshData.projectLeadEmail, "fictional@example.com"); assert.equal(freshData.arbitraryLegacyField, "unchanged");
    assert.ok(!Object.hasOwn(fresh, "apiRevision")); assert.ok(!trace.some(t => t[1] === LEDGER));
    // Restore the legacy fixture without invoking a new code path.
    putObject(INDEX, [old]);
  });
  process.env.RESEARCH_DRAFT_API_ENABLED = "true"; process.env.RESEARCH_DRAFT_API_KEYS = keys;
  await check("FLAG ON missing and empty ledger: actual legacy new/save/read/list/delete unchanged", async () => {
    assert.ok(!objects.has(LEDGER));
    for (const kind of ["individual", "foundation", "corporate"]) await legacyWhileEnabled("missing ledger", false, kind);
    putObject(LEDGER, emptyState());
    for (const kind of ["individual", "foundation", "corporate"]) await legacyWhileEnabled("empty ledger", false, kind);
    objects.delete(LEDGER); // Restore missing-ledger create/bootstrap fixture.
  });
  let id, foundationId;
  await check("concrete bound runtime creates both types; actual My Profiles/get owners return normal builders", async () => {
    assert.ok(runtimeDependencies().store, "not a hardcoded unbound runtime");
    for (const kind of ["individual", "foundation"]) {
      const input = { client_code: "ABC/JG", [kind === "individual" ? "prospect_name" : "foundation_name"]: `Fictional ${kind}`,
        rating: { catapult_rating: "6A", stars: 2 }, ...(kind === "individual" ? { additional_information: "**Prospect:**\nOriginal", stock_value: "$1 M" }
          : { address: ["100 Example St", "Suite 200"], financial_data: "**Assets:** $5 M" }) };
      const r = await handle(apiReq("POST", input), { create: kind }, runtimeDependencies());
      assert.equal(r.status, 201); const result = await r.json();
      if (kind === "individual") id = result.id; else foundationId = result.id;
      const profile = await owner.getProfile(result.id);
      assert.equal(profile.status, "draft"); assert.equal(profile.type, kind); assert.equal(profile.data.__draftApiRevision, 1);
      assert.equal(profile.data.projectLeadEmail, "");
    }
    const list = await owner.listProfiles();
    assert.ok(list.some(e => e.id === legacyId)); assert.ok(list.some(e => e.id === id)); assert.ok(list.some(e => e.id === foundationId));
    assert.ok(!objects.has(`research-profiles/data/${id}.json`), "no legacy copy or index rewrite for API create");
    assert.equal(JSON.parse(objects.get(INDEX).bytes).length, 1);
  });
  await check("FLAG ON populated ledger: actual legacy new/save/read/list/delete unchanged", async () => {
    for (const kind of ["individual", "foundation", "corporate"]) await legacyWhileEnabled("populated ledger", false, kind);
  });
  await check("FLAG ON API corruption/outage/oversize cannot block legacy, but API-tagged and unknown IDs fail closed", async () => {
    const saved = objects.get(LEDGER);
    const unknown = "00000000-0000-4000-8000-000000000099";
    for (const fault of ["corruption", "outage", "oversize"]) {
      if (fault === "corruption") putObject(LEDGER, "invalid ledger");
      else headHook = async (p, meta) => {
        if (p !== LEDGER) return meta;
        if (fault === "outage") throw new Error("synthetic API ledger outage");
        return { ...meta, size: 32 * 1024 * 1024 + 1 };
      };
      assert.ok(await owner.getProfile(legacyId), "known legacy read must not depend on API ledger");
      for (const kind of ["individual", "foundation", "corporate"]) await legacyWhileEnabled(fault, true, kind);
      await assert.rejects(() => owner.listProfiles(), "strict callers must not mistake partial list for complete");
      const index = objects.get(INDEX).bytes.toString(), start = trace.length;
      for (const target of [id, unknown]) {
        await assert.rejects(() => owner.getProfile(target));
        await assert.rejects(() => owner.deleteProfile(target));
        assert.equal((await humanSave(target, { name: "must not copy", __draftApiRevision: 1 })).status, 500);
        assert.equal((await humanSave(target, { name: "must not copy" })).status, 500);
        assert.ok(!objects.has(`research-profiles/data/${target}.json`));
      }
      // Even a known legacy ID cannot erase an incoming reserved API token.
      assert.equal((await humanSave(legacyId, { name: "must not erase marker", __draftApiRevision: 1 })).status, 500);
      assert.equal(objects.get(INDEX).bytes.toString(), index);
      assert.ok(!trace.slice(start).some(t => t[0] === "put"), "denied identities never write either store");
      headHook = null; objects.set(LEDGER, saved);
    }
    const healthy = await (await saveRoute.GET(new Request("https://www.catapultfr.com/api/research-profiles"))).json();
    assert.ok(!healthy.apiProfilesUnavailable, "recovery clears the degraded-list marker");
    assert.ok(healthy.profiles.some(e => e.id === id));
    getHook = async (p, bytes) => {
      if (p === INDEX) throw new Error("synthetic legacy index failure");
      return bytes;
    };
    await assert.rejects(() => owner.profileListing(), "legacy index errors must not be disguised as partial success");
    getHook = null;
    const view = fs.readFileSync("app/research/page.tsx", "utf8");
    assert.match(view, /json.apiProfilesUnavailable/);
    assert.match(view, /API-created profiles are temporarily unavailable/);
  });
  await check("HEAD movement during either read stage rereads: concurrent same-revision PATCH is 200/412", async () => {
    const original = structuredClone(ledger());
    for (const stage of [2, 3, 8, 9]) {
      const before = structuredClone(ledger()), revision = before.records[id].revision;
      let heads = 0, winner;
      headHook = async (p, meta) => {
        if (p !== LEDGER || ++heads !== stage) return meta;
        headHook = null; // Winner traverses the same actual handler/Blob owner.
        winner = await handle(apiReq("PATCH", { stock_value: `WINNER-${stage}` },
          { "if-match": `"${revision}"` }), { id }, runtimeDependencies());
        const o = objects.get(p);
        return { pathname: p, size: o.bytes.length, etag: o.etag };
      };
      const loser = await handle(apiReq("PATCH", { stock_value: `LOSER-${stage}` },
        { "if-match": `"${revision}"` }), { id }, runtimeDependencies());
      assert.equal(winner.status, 200);
      assert.equal(loser.status, 412);
      assert.equal((await loser.json()).error.code, "revision_mismatch");
      const after = ledger();
      assert.equal(after.records[id].revision, revision + 1);
      assert.equal(after.records[id].data.stockValue, `WINNER-${stage}`);
      assert.deepEqual(Object.keys(after.records), Object.keys(before.records));
      assert.deepEqual(after.records[foundationId], before.records[foundationId]);
      assert.deepEqual(after.receipts, before.receipts);
      console.log(`  HEAD ${stage}: winner=200 loser=412 revision=${revision}->${after.records[id].revision}; no losing overwrite`);
    }
    // Keep the preexisting owner checks' fixture unchanged.
    putObject(LEDGER, original);
  });
  await check("read contention is bounded; stable-token byte/size/path corruption and provider faults do not retry", async () => {
    let heads = 0, callbacks = 0;
    headHook = async (p, meta) => {
      if (p !== LEDGER) return meta;
      if (++heads % 2 === 0) putObject(p, ledger()); // Simulate another canonical generation.
      const o = objects.get(p);
      return { pathname: p, size: o.bytes.length, etag: o.etag };
    };
    await assert.rejects(() => draftBlobStore().transact(() => { callbacks++; }),
      e => e.status === 503 && e.code === "store_busy");
    headHook = null;
    assert.equal(heads, 16); assert.equal(callbacks, 0);
    for (const fault of ["size", "path", "bytes", "json", "provider"]) {
      let calls = 0, applied = false;
      headHook = async (p, meta) => {
        calls++;
        if (fault === "provider") throw new Error("synthetic read fault");
        if (calls === 2 && fault === "size") return { ...meta, size: meta.size + 1 };
        if (calls === 2 && fault === "path") return { ...meta, pathname: "wrong/path" };
        return meta;
      };
      let gets = 0;
      getHook = async (p, bytes) => {
        gets++;
        if (fault === "bytes" && gets === 2) {
          const changed = Buffer.from(bytes); changed[0] = 32; return changed;
        }
        if (fault === "json") { const bad = Buffer.alloc(bytes.length, 32); return bad; }
        return bytes;
      };
      const puts = trace.filter(t => t[0] === "put").length;
      await assert.rejects(() => draftBlobStore().transact(() => { applied = true; }),
        e => !(e.status === 503));
      assert.equal(trace.filter(t => t[0] === "put").length, puts);
      assert.equal(applied, false);
      assert.ok(calls <= 3, `${fault} must fail without retry`);
      headHook = null; getHook = null;
    }
  });
  await check("ambiguous accepted writes and generic read errors are not replayed", async () => {
    let reads = 0, changes = 0, writes = 0;
    const fault = new Error("ambiguous provider write");
    const store = atomicStore({
      async read() { reads++; return { token: "canonical", state: ledger() }; },
      async replace() { writes++; throw fault; },
    });
    await assert.rejects(() => store.transact(s => { changes++; s.rate = {}; }), e => e === fault);
    assert.deepEqual([reads, changes, writes], [1, 1, 1]);
    const before = ledger().rate["bridge-test"].count;
    afterCommitError = fault;
    const puts = trace.filter(t => t[0] === "put").length;
    await assert.rejects(() => draftBlobStore().transact(s => { s.rate["bridge-test"].count++; }), e => e === fault);
    assert.equal(trace.filter(t => t[0] === "put").length, puts + 1);
    assert.equal(ledger().rate["bridge-test"].count, before + 1, "accepted write retained, never blindly replayed");
    reads = 0;
    await assert.rejects(() => atomicStore({
      async read() { reads++; throw fault; }, async replace() { throw new Error("must not write"); },
    }).transact(() => {}), e => e === fault);
    assert.equal(reads, 1);
  });
  await check("actual human save route returns next token, reconciles fields, and rejects two sequential stale tabs", async () => {
    const tabA = (await owner.getProfile(id)).data, tabB = structuredClone(tabA);
    tabA.additionalInformation = "**Prospect:**\nHUMAN_EDIT\n__Keep underline__";
    const first = await humanSave(id, tabA);
    assert.equal(first.status, 200); const saved = await first.json();
    assert.equal(saved.profile.apiRevision, 2);
    const stale = await humanSave(id, { ...tabB, stockValue: "$stale" });
    assert.equal(stale.status, 412); assert.equal(ledger().records[id].data.stockValue, "$1 M");
    // Simulate the existing builders' new conditional response-token update.
    tabA.__draftApiRevision = saved.profile.apiRevision; tabA.estimatedNetWorth = "$8 M";
    const second = await humanSave(id, tabA);
    assert.equal(second.status, 200); assert.equal((await second.json()).profile.apiRevision, 3);
    const patched = await handle(apiReq("PATCH", { stock_value: "$2 M" }), { id }, runtimeDependencies());
    assert.equal(patched.status, 200);
    assert.equal(ledger().records[id].data.additionalInformation, tabA.additionalInformation);
    assert.equal(ledger().records[id].fields.additional_information, tabA.additionalInformation);
    assert.equal(ledger().records[id].data.estimatedNetWorth, "$8 M");
  });
  await check("Foundation human save reconciles financial data without duplicated rating or lost newline", async () => {
    const human = (await owner.getProfile(foundationId)).data;
    human.financialData += "\n\nHUMAN_FINANCIAL_EDIT";
    assert.equal((await humanSave(foundationId, human, "draft", "foundation")).status, 200);
    const before = ledger().records[foundationId].data.financialData;
    assert.equal((await handle(apiReq("PATCH", { phone: "555-0101" }), { id: foundationId }, runtimeDependencies())).status, 200);
    assert.equal(ledger().records[foundationId].data.financialData, before);
    assert.equal((before.match(/Wealth Rating/g) || []).length, 1);
    assert.equal(ledger().records[foundationId].data.address, "100 Example St\nSuite 200");
  });
  await check("real Blob CAS: human approval during API write wins; API cannot restore Draft", async () => {
    const human = (await owner.getProfile(id)).data;
    const hook = pauseWrite(s => s.records[id]?.data.stockValue === "API_RACE_SENTINEL");
    const pending = handle(apiReq("PATCH", { stock_value: "API_RACE_SENTINEL" }), { id }, runtimeDependencies());
    await hook.reached;
    assert.equal((await humanSave(id, human, "approved")).status, 200);
    hook.unblock();
    assert.equal((await pending).status, 409);
    assert.equal(ledger().records[id].status, "approved"); assert.notEqual(ledger().records[id].data.stockValue, "API_RACE_SENTINEL");
    assert.equal((await handle(apiReq("PATCH", { stock_value: "no" }), { id }, runtimeDependencies())).status, 409);
    // A human may deliberately return it to Draft; use the current token.
    assert.equal((await humanSave(id, (await owner.getProfile(id)).data, "draft")).status, 200);
  });
  await check("real Blob CAS: API edit during human save wins; stale human body cannot overwrite it", async () => {
    const human = (await owner.getProfile(id)).data;
    human.estimatedNetWorth = "HUMAN_RACE_SENTINEL";
    const hook = pauseWrite(s => s.records[id]?.data.estimatedNetWorth === "HUMAN_RACE_SENTINEL");
    const pending = humanSave(id, human);
    await hook.reached;
    assert.equal((await handle(apiReq("PATCH", { stock_value: "$3 M" }), { id }, runtimeDependencies())).status, 200);
    hook.unblock(); assert.equal((await pending).status, 412);
    assert.equal(ledger().records[id].data.stockValue, "$3 M");
    assert.notEqual(ledger().records[id].data.estimatedNetWorth, "HUMAN_RACE_SENTINEL");
  });
  await check("API-owned DELETE explicitly 409; legacy DELETE remains unchanged; no unsafe fallback", async () => {
    const before = objects.get(LEDGER).bytes.toString();
    const denied = await idRoute.DELETE(new Request("https://www.catapultfr.com/x", { method: "DELETE" }), { params: Promise.resolve({ id }) });
    assert.equal(denied.status, 409); assert.equal(objects.get(LEDGER).bytes.toString(), before);
    assert.equal((await owner.getProfile("constructor")), null, "prototype names cannot be mistaken for API records");
    const removed = await idRoute.DELETE(new Request("https://www.catapultfr.com/x", { method: "DELETE" }), { params: Promise.resolve({ id: legacyId }) });
    assert.equal(removed.status, 200); assert.deepEqual(JSON.parse(objects.get(INDEX).bytes), []); assert.ok(objects.has(legacyPath));
  });
  await check("provider failure cannot partially update a profile; disabled API tokens cannot create legacy copies", async () => {
    const before = ledger().records[id];
    const human = (await owner.getProfile(id)).data; human.stockValue = "FAIL_SENTINEL";
    injectedError = new Error("synthetic provider failure");
    assert.equal((await humanSave(id, human)).status, 500);
    assert.deepEqual(ledger().records[id], before);
    delete process.env.RESEARCH_DRAFT_API_ENABLED;
    const start = trace.length;
    assert.equal((await humanSave(id, human)).status, 409);
    assert.equal((await handle(apiReq("POST", { client_code: "ABC", prospect_name: "off" }), { create: "individual" }, runtimeDependencies())).status, 404);
    assert.ok(!trace.slice(start).some(t => t[1] === LEDGER));
    assert.ok(!objects.has(`research-profiles/data/${id}.json`));
  });
  console.log(`PASS ${count} actual-owner bridge check groups; concrete Blob adapter exercised with synthetic provider only.`);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
