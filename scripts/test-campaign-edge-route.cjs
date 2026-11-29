// Composed assistant route + real full website corpus, fake session/store/AI only.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), ts = require("typescript"), Module = require("node:module");
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (m, filename) => m._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, resolveJsonModule: true } }).outputText, filename);
let session = { tenantId: "synthetic-a", email: "a@example.invalid" };
const records = new Map([
  ["synthetic-a/own-campaign", { id: "own-campaign", name: "Own Fictional Org", goal: 5000000, constituents: [{ name: "Own Fictional Prospect", state: "", given: 0, ds: { capacity: 250000, rating: "A", source: "sample", confidence: "high" } }], createdAt: "", prospects: [], gifts: [{ donor: "Own donor", kind: "gift", amount: 165000, date: null }, { donor: "Own donor", kind: "pledge", amount: 300000, date: null }] }],
  ["synthetic-b/other-campaign", { id: "other-campaign", name: "Other Private Fictional Org", goal: 9e6, createdAt: "", prospects: [], gifts: [] }],
]);
const original = Module._load;
Module._load = function(name, parent, main) {
  if (name === "server-only") return {}; // Next enforces this boundary in the real build.
  if (name === "@/lib/campaign-platform/server") return {
    currentSession: async () => session,
    getStore: async () => ({ getCampaign: async (s, id) => records.get(`${s.tenantId}/${id}`) ?? null }),
  };
  if (name.startsWith("@/")) name = path.join(process.cwd(), name.slice(2));
  return original.call(this, name, parent, main);
};
delete process.env.OPENAI_API_KEY;
process.env.PORTAL_WRITE_SECRET = "fictional-offline-test-only";
process.env.ENGAGE_CAMPAIGN_URL = "https://edge-fixture.invalid/assist";
const requests = [], logs = [];
global.fetch = async (url, init) => {
  assert.equal(url, "https://edge-fixture.invalid/assist", "no real network");
  requests.push(JSON.parse(init.body));
  return new Response(JSON.stringify({ text: "Synthetic Edge answer" }), { status: 200 });
};
const { POST } = require("../app/api/campaign-platform/assistant/route.ts");
const req = body => new Request("https://fixture.invalid/api/campaign-platform/assistant", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const body = campaignId => ({ campaignId, messages: [{ role: "user", content: "How do you build an annual fund program?" }] });
(async () => {
  const oldLog = console.log; console.log = line => logs.push(JSON.parse(line));
  try {
    const r = await POST(req(body("own-campaign")));
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { answer: "Synthetic Edge answer", limited: false }, "API exposes no sources/corpus/trace");
    assert.equal(requests.length, 1);
    const system = requests[0].system;
    assert.match(system, /You are Edge/); assert.match(system, /annual funds/);
    assert.match(system, /Own Fictional Org/); assert.doesNotMatch(system, /Other Private Fictional Org/);
    assert.match(system, /\$465,000/); assert.match(system, /\$165,000/); assert.match(system, /\$300,000/);
    assert.ok(system.length <= 39000);
    assert.ok(logs[0].cpAssistant.website.length > 0, "website evidence actually reaches composed route");
    assert.ok(logs[0].cpAssistant.website.every(c => c.id && c.url && Object.keys(c).length === 2));
    assert.ok(logs[0].cpAssistant.website.some(c => /annual.fund|annual.giving/.test(c.url)));


    const exact = await POST(req({ campaignId: "own-campaign", messages: [{ role: "user", content: "How many prospects are in the $250k gift chart level and who are they?" }] }));
    const exactBody = await exact.json();
    assert.match(exactBody.answer, /Open prospects: 1/);
    assert.match(exactBody.answer, /Own Fictional Prospect/);
    assert.equal(requests.length, 1, "exact full count/list never asks AI to guess");
    const other = await POST(req({ campaignId: "other-campaign", messages: [{ role: "user", content: "Who are the prospects at the $250k level?" }] }));
    assert.doesNotMatch((await other.json()).answer, /Own Fictional Prospect|Other Private Fictional Org/);
    await POST(req(body("other-campaign")));
    assert.doesNotMatch(requests[1].system, /Other Private Fictional Org/);
    assert.match(requests[1].system, /No campaign has been saved/);
    await POST(req(body(undefined)));
    assert.match(requests[2].system, /No campaign has been saved/);
    session = null;
    assert.equal((await POST(req(body("own-campaign")))).status, 401);
    assert.equal(requests.length, 3, "signed-out request never reaches AI");
    session = { tenantId: "synthetic-a", email: "a@example.invalid" };
    assert.equal((await POST(req({ campaignId: "own-campaign", messages: [] }))).status, 400);
    assert.equal(requests.length, 3);
  } finally { console.log = oldLog; }
  console.log("PASS Edge composed route: real website retrieval, broad persona, bounded prompt, received/committed distinction, private session scope, pre-upload, no visible sources, internal id/url trace, signed-out refusal");
})().catch(e => { console.error(e); process.exitCode = 1; });
