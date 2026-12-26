import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import fs from "node:fs";
import { handle, type Dependencies } from "../lib/research-draft-api/handler";
import { validate, toStored, mergeFields, normalizeImages, ApiError } from "../lib/research-draft-api/model";
import { parseKeys } from "../lib/research-draft-api/auth";
import { atomicStore, emptyState, type State } from "../lib/research-draft-api/store";
const bearer = "fictional-offline-test-key-not-a-real-credential";
const key = (id: string, token = bearer, scopes = ["research:draft:create", "research:draft:update", "research:draft:read"]) => ({
  id, salt: "01".repeat(16), hash: scryptSync(token, Buffer.from("01".repeat(16), "hex"), 32).toString("hex"), scopes,
});
let state = emptyState(), generation = 0, conflicts = 0, renders = 0;
const store = atomicStore({
  async read() { return { token: String(generation), state: structuredClone(state) }; },
  async replace(token, next) {
    if (conflicts > 0) { conflicts--; generation++; return false; }
    if (token !== String(generation)) return false;
    state = structuredClone(next); generation++; return true;
  },
});
let clock = new Date("2026-12-25T12:00:00Z");
const deps: Dependencies = { enabled: true, keys: JSON.stringify([key("test")]), store, now: () => clock,
  render: async (_, data) => {
    renders++;
    assert.equal(data.catapultRating, undefined);
    assert.equal(data.projectLeadEmail, "");
    return new Response("%PDF-1.7\nfictional", { headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="Fictional Draft.pdf"' } });
  },
};
const req = (method = "POST", value: any = { client_code: "ABC/JG", prospect_name: "Fictional Example" }, headers: Record<string, string> = {}, url = "https://www.catapultfr.com/api/v1/research/drafts/individual") =>
  new Request(url, { method, headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json; charset=utf-8", ...headers }, ...(method === "GET" ? {} : { body: typeof value === "string" ? value : JSON.stringify(value) }) });
let passed = 0;
async function test(name: string, fn: () => unknown) { await fn(); passed++; console.log(`PASS ${name}`); }
async function main() {
  await test("new routes have no mail/paid paths and concrete binding is gated", () => {
    const runtime = fs.readFileSync("lib/research-draft-api/runtime.ts", "utf8");
    assert.match(runtime, /RESEARCH_DRAFT_API_ENABLED === "true" \? \{ store: draftBlobStore\(\) \}/);
    for (const f of fs.readdirSync("lib/research-draft-api")) {
      const source = fs.readFileSync(`lib/research-draft-api/${f}`, "utf8");
      assert.doesNotMatch(source, /email-pdf|sendEmail|sendMail|donoratlas|donorsearch/i);
    }
  });
  await test("disabled routes 404; missing dependency fails closed; no persistence", async () => {
    const before = JSON.stringify(state);
    assert.equal((await handle(req(), { create: "individual" }, { ...deps, enabled: false })).status, 404);
    const held = await handle(req(), { create: "individual" }, { ...deps, store: undefined });
    assert.equal(held.status, 503); assert.equal((await held.json()).error.code, "activation_required");
    assert.equal(JSON.stringify(state), before);
  });
  await test("auth missing/invalid, HTTPS, scopes, current+next rotation and malformed config", async () => {
    assert.equal((await handle(req("POST", {}, { authorization: "" }), { create: "individual" }, deps)).status, 401);
    assert.equal((await handle(req("POST", {}, { authorization: `Bearer ${"z".repeat(40)}` }), { create: "individual" }, deps)).status, 401);
    assert.equal((await handle(req("POST", {}, {}, "http://www.catapultfr.com/x"), { create: "individual" }, deps)).status, 400);
    const readOnly = { ...deps, keys: JSON.stringify([key("read", bearer, ["research:draft:read"])]) };
    assert.equal((await handle(req(), { create: "individual" }, readOnly)).status, 403);
    const next = "another-fictional-offline-test-key";
    const both = { ...deps, keys: JSON.stringify([key("current"), key("next", next)]) };
    assert.equal((await handle(req("POST", undefined, { authorization: `Bearer ${next}` }), { create: "individual" }, both)).status, 201);
    assert.equal(parseKeys(JSON.stringify([key("same"), key("same")])).length, 0);
    assert.equal(parseKeys("{").length, 0);
    assert.equal(parseKeys(JSON.stringify([{ ...key("bad"), hash: ["01".repeat(32)] }])).length, 0);
    assert.equal((await handle(req(), { create: "individual" }, { ...deps, keys: JSON.stringify([key("next", next)]) })).status, 401);
  });
  await test("strict validation and errors leave all profile records untouched", async () => {
    const before = JSON.stringify(state.records);
    for (const field of ["status", "project_lead_email", "project_lead_emails", "projectLeadEmail", "created_via", "revision", "typo"]) {
      const r = await handle(req("POST", { client_code: "ABC", prospect_name: "Fictional", [field]: "x" }), { create: "individual" }, deps);
      assert.equal(r.status, 422, field);
    }
    for (const value of [[], null, {}, { client_code: "ABC", prospect_name: "X", phones: [{ type: "Typo" }] },
      { client_code: "ABC", prospect_name: "X", rating: { stars: 6 } },
      { client_code: "ABC", prospect_name: "X", date_created: "2026-02-30" },
      { client_code: "ABC", prospect_name: "X", additional_information: "Raw tier 6A is not client-facing." },
      { client_code: "ABC", prospect_name: "X", boards: "<b>HTML</b>" }]) {
      assert.equal((await handle(req("POST", JSON.stringify(value)), { create: "individual" }, deps)).status, 422);
    }
    assert.equal((await handle(req("POST", "{"), { create: "individual" }, deps)).status, 400);
    assert.equal((await handle(req("POST", {}, { "content-type": "text/plain" }), { create: "individual" }, deps)).status, 415);
    assert.equal((await handle(req("POST", {}, { "content-length": String(26 * 1024 * 1024) }), { create: "individual" }, deps)).status, 413);
    assert.equal(JSON.stringify(state.records), before);
  });
  // Reset rate budget after validation cases, using a later fixed clock, not a bypass.
  clock = new Date("2026-12-25T12:01:00Z");
  let id = "";
  await test("create Individual: Draft, blank lead, audit/defaults, arrays, totals, rating first save", async () => {
    const response = await handle(req("POST", { client_code: "ABC/JG", prospect_name: "Fictional Individual", cptid: "001",
      rating: { catapult_rating: "6A", stars: 2 }, phones: [{ type: "Other", custom_label: "Assistant", number: "555-0101" }],
      children: [{ name: "Example", other_info: "Child" }], education: [{ institution: "Example", degree: "MBA", year: "2001" }],
      philanthropic_history: [{ recipient: "Example Charity", category: "Education", amount: "$5,000" }],
      real_estate: [{ value: "$1.5M", purchase_info: "Example purchase" }, { value: "$123.45" }],
      political_contributions: [{ organization: "Example Committee", amount: "$500.50" }],
      additional_information: "**Prospect:**\nLine one\nLine two __underlined__",
      solicitation_tips: "Ask about impact.", realEstateValue: "wrong",
    }), { create: "individual" }, deps);
    assert.equal(response.status, 201);
    const r = await response.json(); id = r.id;
    assert.equal(r.status, "Draft"); assert.equal(r.revision, 1); assert.equal(r.created_via, "api");
    assert.equal(r.date_created, "2026-12-25"); assert.equal(r.warnings.length, 1);
    const d = state.records[id].data;
    assert.equal(d.wealthRating, "1-4"); assert.equal(d.catapultRating, "6A"); assert.equal(d.projectLeadEmail, "");
    assert.equal(d.realEstateValue, "$1,500,123.45"); assert.equal(d.realEstatePropertyCount, "2");
    assert.equal(d.nonPhilanthropicPoliticalGiving, "$500.50");
    assert.equal(d.phones[0].customType, "Assistant"); assert.equal(d.childrenRows[0].otherInfo, "Child");
    assert.equal(d.otherGiving[0].giving, "Education");
    assert.ok(d.additionalInformation.includes("Line one\nLine two __underlined__"));
    assert.equal(d.recommendedAskAmount, "TBD");
  });
  await test("all five star codes written before render; conflicts rejected", () => {
    for (let stars = 1; stars <= 5; stars++) {
      const { fields } = validate("individual", { client_code: "ABC", prospect_name: "Fictional", rating: { stars } }, true);
      assert.equal(toStored("individual", fields).wealthRating, `1-${6 - stars}`);
    }
    assert.throws(() => validate("individual", { rating: { stars: 2 }, wealth_rating_code: "1-1" }, false), ApiError);
    assert.throws(() => validate("individual", { wealth_rating_code: "2-1" }, false), ApiError);
  });
  await test("PATCH replace/clear, helper replacement, rich text preservation, no-op revision, stale If-Match", async () => {
    const originalRich = state.records[id].fields.additional_information;
    const r = await handle(req("PATCH", { stock_value: "$5 M", phones: [], spouse_name: null, solicitation_tips: "New advice." }, { "if-match": '"1"' }), { id }, deps);
    assert.equal(r.status, 200);
    assert.equal(state.records[id].revision, 2);
    assert.equal(state.records[id].fields.additional_information, originalRich);
    assert.deepEqual(state.records[id].data.phones, []);
    assert.equal(state.records[id].data.spouseName, "");
    assert.doesNotMatch(state.records[id].data.additionalInformation, /Ask about impact/);
    const snap = structuredClone(state.records[id]);
    assert.equal((await handle(req("PATCH", { stock_value: "$5 M", phones: [], spouse_name: null, solicitation_tips: "New advice." }), { id }, deps)).status, 200);
    assert.deepEqual(state.records[id], snap);
    assert.equal((await handle(req("PATCH", { net_worth: "changed" }, { "if-match": '"1"' }), { id }, deps)).status, 412);
    assert.deepEqual(state.records[id], snap);
    const merged = mergeFields({ additional_information: "Base\n\n**Solicitation Tips:**\nOld", solicitation_tips: "Old" }, { solicitation_tips: "New" });
    assert.equal(toStored("individual", merged).additionalInformation, "Base\n\n**Solicitation Tips:**\nNew");
  });
  await test("Foundation exact keys, multiline address, contacts, numeric stars only, future grant distinction", async () => {
    const r = await handle(req("POST", { client_code: "ABC", foundation_name: "Fictional Foundation",
      address: ["100 Example St", "Suite 200", "Example City"], rating: { catapult_rating: "6A", stars: 2 },
      giving_capacity_5yr: "$100 K", financial_data: "**Assets:** $5 M", mission_giving_priorities: "Example mission",
      executives: [{ name: "Fictional Person", phone: ["555-0101", "555-0102"], email: "example@example.com" }],
      grants_paid: [{ year: "2025", grantee_note: "Example Paid", amount: "$100" }],
      grants_approved_future: [{ year: "2025", grantee_note: "Example Future", amount: "$200" }],
      required_attachments: ["IRS letter", "Budget"], other_pertinent_information: "Example info", solicitation_tips: "Example advice",
    }), { create: "foundation" }, deps);
    assert.equal(r.status, 201); const result = await r.json(); const d = state.records[result.id].data;
    assert.equal(d.address, "100 Example St\nSuite 200\nExample City"); assert.equal(d.missionPurpose, "Example mission");
    assert.equal(d.executives[0].contactInfo, "555-0101 / 555-0102 | example@example.com");
    assert.match(d.financialData, /2 of 5 Stars/); assert.doesNotMatch(d.financialData, /6A/);
    assert.equal(d.selectedGrants[0].grantee, "Example Paid");
    assert.equal(d.selectedGrants[1].grantee, "Approved for future payment: Example Future");
    assert.match(d.applicationInformation, /\*\*Required Attachments:\*\*\n- IRS letter\n- Budget/);
    assert.ok(d.applicationInformation.indexOf("Required Attachments") < d.applicationInformation.indexOf("Other Pertinent Information"));
  });
  await test("read back, PDF snapshot/no mail, no historical revision promise and no DELETE", async () => {
    const read = await handle(req("GET"), { id }, deps);
    assert.equal(read.status, 200); assert.equal((await read.json()).stock_value, "$5 M");
    const before = structuredClone(state.records);
    const r = await handle(req("GET"), { id, pdf: true }, deps);
    assert.equal(r.status, 200); assert.equal(r.headers.get("x-profile-revision"), "2");
    assert.equal(r.headers.get("x-profile-status"), "Draft"); assert.equal(renders, 1);
    assert.equal(r.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(state.records, before);
    assert.equal((await handle(req("GET", undefined, {}, "https://www.catapultfr.com/x?revision=1"), { id, pdf: true }, deps)).status, 422);
    assert.equal((await handle(req("DELETE", {}), { id }, deps)).status, 405);
    assert.equal((await handle(req("GET"), { id: "bad-id" }, deps)).status, 404);
  });
  await test("idempotency hashes actual body, stable same-body replay, conflicting-body 409", async () => {
    const payload = { client_code: "ABC", prospect_name: "Fictional Replay" };
    const first = await handle(req("POST", payload, { "idempotency-key": "fictional-replay" }), { create: "individual" }, deps);
    const a = await first.json();
    const second = await handle(req("POST", { prospect_name: payload.prospect_name, client_code: payload.client_code }, { "idempotency-key": "fictional-replay" }), { create: "individual" }, deps);
    assert.deepEqual(await second.json(), a);
    assert.equal((await handle(req("POST", { ...payload, prospect_name: "Different Actual Body" }, { "idempotency-key": "fictional-replay" }), { create: "individual" }, deps)).status, 409);
  });
  clock = new Date("2026-12-25T12:02:00Z");
  await test("non-drafts cannot be updated/read/rendered; legacy IDs cannot be touched", async () => {
    for (const status of ["approved", "sent_for_approval"] as const) {
      state.records[id].status = status; const before = structuredClone(state.records);
      assert.equal((await handle(req("PATCH", { net_worth: "bad" }), { id }, deps)).status, 409);
      assert.equal((await handle(req("GET"), { id, pdf: true }, deps)).status, 409);
      assert.deepEqual(state.records, before);
    }
    assert.equal((await handle(req("PATCH", {}), { id: "00000000-0000-4000-8000-000000000000" }, deps)).status, 404);
    state.records[id].status = "draft";
  });
  await test("human approval during API PATCH wins without an overwrite", async () => {
    let calls = 0;
    const racing: Dependencies = { ...deps, store: {
      async transact(fn) {
        calls++;
        if (calls === 3) { state.records[id].status = "approved"; state.records[id].revision++; }
        return store.transact(fn);
      },
    } };
    const previous = state.records[id].data.stockValue;
    assert.equal((await handle(req("PATCH", { stock_value: "must not overwrite approval" }), { id }, racing)).status, 409);
    assert.equal(state.records[id].status, "approved"); assert.equal(state.records[id].data.stockValue, previous);
    state.records[id].status = "draft";
  });
  await test("atomic adapter retries CAS, preserves concurrent records, and rolls back callback errors", async () => {
    conflicts = 1;
    const count = Object.keys(state.records).length;
    const responses = await Promise.all(Array.from({ length: 3 }, () => handle(req(), { create: "individual" }, deps)));
    assert.ok(responses.every(r => r.status === 201)); assert.equal(Object.keys(state.records).length, count + 3);
    const before = structuredClone(state);
    await assert.rejects(store.transact(s => { s.records = {}; throw new Error("synthetic failure"); }));
    assert.deepEqual(state, before);
  });
  await test("concurrent PATCH with same revision: one wins, one 412; no overwritten winner", async () => {
    const revision = state.records[id].revision;
    const results = await Promise.all(["$1 M", "$2 M"].map(stock_value => handle(req("PATCH", { stock_value }, { "if-match": `"${revision}"` }), { id }, deps)));
    assert.deepEqual(results.map(r => r.status).sort(), [200, 412]);
    assert.equal(state.records[id].revision, revision + 1);
  });
  await test("base64 actual image normalization, image clear, pixel/type/URL guards", async () => {
    const sharp = (await import("sharp")).default;
    const png = await sharp({ create: { width: 1200, height: 600, channels: 4, background: "#ffd70080" } }).png().toBuffer();
    const { fields } = validate("individual", { profile_photo: { content_type: "image/png", data_base64: png.toString("base64") } }, false);
    const n = await normalizeImages(fields);
    const image = await sharp(Buffer.from(n.profile_photo.data_base64, "base64")).metadata();
    assert.equal(image.format, "jpeg"); assert.equal(image.width, 1000); assert.equal(image.height, 500);
    assert.match(toStored("individual", n).photo, /^data:image\/jpeg;base64,/);
    assert.equal(toStored("individual", mergeFields(n, { profile_photo: null })).photo, "");
    assert.throws(() => validate("individual", { profile_photo: { content_type: "image/png", url: "https://127.0.0.1/x" } }, false), ApiError);
    assert.throws(() => validate("individual", { profile_photo: { content_type: "image/svg+xml", data_base64: "eA==" } }, false), ApiError);
    await assert.rejects(normalizeImages({ profile_photo: { content_type: "image/jpeg", data_base64: png.toString("base64") } }), ApiError);
    const big = Buffer.alloc(8 * 1024 * 1024 + 1).toString("base64");
    assert.throws(() => validate("individual", { profile_photo: { content_type: "image/png", data_base64: big } }, false), ApiError);
  });
  clock = new Date("2026-12-25T12:03:00Z");
  await test("shared durable per-key 60/minute rate limit and Retry-After", async () => {
    for (let i = 0; i < 60; i++) assert.equal((await handle(req("GET"), { id }, deps)).status, 200);
    const r = await handle(req("GET"), { id }, { ...deps }); // distinct handler deps, same durable coordinator
    assert.equal(r.status, 429); assert.equal(r.headers.get("retry-after"), "60");
    clock = new Date("2026-12-25T12:04:00Z");
    assert.equal((await handle(req("GET"), { id }, deps)).status, 200);
  });
  console.log(`PASS ${passed} focused draft API checks; synthetic-only, no production writes, no mail or paid calls.`);
}
main().catch(e => { console.error(e); process.exitCode = 1; });
