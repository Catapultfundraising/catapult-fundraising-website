// Composed mapper -> new PDF adapter -> unchanged real renderer; fictional data only.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), Module = require("node:module"), ts = require("typescript");
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (m, f) => {
  m._compile(ts.transpileModule(fs.readFileSync(f, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, f);
};
const load = Module._load;
Module._load = function(n, p, main) {
  return load.call(this, n.startsWith("@/") ? path.join(process.cwd(), n.slice(2)) : n, p, main);
};
const { toStored } = require("../lib/research-draft-api/model.ts");
const { runtimeDependencies } = require("../lib/research-draft-api/runtime.ts");
const { atomicStore, emptyState } = require("../lib/research-draft-api/store.ts");
const { handle } = require("../lib/research-draft-api/handler.ts");
const { scryptSync } = require("node:crypto");
async function inspect(bytes) {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n++) pages.push((await (await pdf.getPage(n)).getTextContent()).items.filter(i => i.str));
  await pdf.cleanup(); return pages;
}
async function main() {
  const raw = "fictional-pdf-adapter-test-not-a-real-key";
  const salt = "02".repeat(16);
  const keys = JSON.stringify([{ id: "pdf-test", salt, hash: scryptSync(raw, Buffer.from(salt, "hex"), 32).toString("hex"), scopes: ["research:draft:read"] }]);
  const id = "00000000-0000-4000-8000-000000000001";
  let state = emptyState(), generation = 0;
  const store = atomicStore({
    async read() { return { token: String(generation), state: structuredClone(state) }; },
    async replace(token, next) { if (token !== String(generation)) return false; state = structuredClone(next); generation++; return true; },
  });
  async function pdf(kind, fields, label) {
    state.records[id] = { id, type: kind, status: "draft", created_via: "api", revision: 1,
      fields, data: toStored(kind, fields), created_at: "2026-12-25T12:00:00Z", updated_at: "2026-12-25T12:00:00Z" };
    const before = JSON.stringify(state.records);
    const res = await handle(new Request(`https://www.catapultfr.com/api/v1/research/drafts/${id}/pdf`, {
      headers: { authorization: `Bearer ${raw}` },
    }), { id, pdf: true }, { ...runtimeDependencies(), enabled: true, keys, store });
    assert.equal(res.status, 200); assert.equal(res.headers.get("x-profile-revision"), "1");
    assert.equal(JSON.stringify(state.records), before);
    const bytes = Buffer.from(await res.arrayBuffer());
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
    if (process.env.DRAFT_API_PROOF_DIR) {
      fs.mkdirSync(process.env.DRAFT_API_PROOF_DIR, { recursive: true });
      fs.writeFileSync(path.join(process.env.DRAFT_API_PROOF_DIR, label + ".pdf"), bytes);
    }
    return inspect(bytes);
  }
  for (let stars = 1; stars <= 5; stars++) {
    const pages = await pdf("individual", { client_code: "ABC/JG", prospect_name: "Fictional Draft PDF",
      date_created: "2026-12-25", rating: { catapult_rating: "6A", stars },
      additional_information: "**Prospect:**\nFICTIONAL_LINE_ONE\nFICTIONAL_LINE_TWO",
    }, `individual-${stars}-stars`);
    const text = pages.flat().map(i => i.str).join(" ");
    assert.match(text, /Fictional Draft PDF/); assert.match(text, /FICTIONAL_LINE_ONE/);
    assert.doesNotMatch(text, /\b6A\b/); assert.doesNotMatch(text, /\b1-[1-5]\b/);
    console.log(`PASS actual API PDF path: Individual ${stars} stars mapping, text/markdown preserved, no raw tiers, no record mutation`);
  }
  const pages = await pdf("foundation", { client_code: "ABC/JG", foundation_name: "Fictional Foundation PDF",
    date_created: "2026-12-25", address: ["100 Example Street", "Suite 200", "Example City, TX 78000"],
    rating: { catapult_rating: "6A", stars: 2 }, financial_data: "**Assets:** $5 M",
    grants_approved_future: [{ year: "2025", grantee_note: "Fictional Future Grant", amount: "$100" }],
  }, "foundation-multiline-stars");
  const text = pages.flat().map(i => i.str).join(" ");
  assert.match(text, /Fictional Foundation PDF/); assert.match(text, /2 of 5 Stars/);
  assert.match(text, /Approved for future payment:/); assert.doesNotMatch(text, /\b6A\b/);
  const street = pages[0].find(i => i.str.includes("100 Example Street"));
  const suite = pages[0].find(i => i.str.includes("Suite 200"));
  const city = pages[0].find(i => i.str.includes("Example City, TX"));
  assert.ok(street && suite && city, "all address lines are on page one");
  assert.ok(street.transform[5] > suite.transform[5] && suite.transform[5] > city.transform[5],
    "multiline address has distinct descending baselines");
  console.log("PASS actual API Foundation PDF: address lines on distinct baselines; numeric stars/future grants; no raw tiers");
}
main().catch(e => { console.error(e); process.exitCode = 1; });
