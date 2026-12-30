const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict"), ts = require("typescript"), Module = require("node:module");
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (m, filename) => m._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, resolveJsonModule: true } }).outputText, filename);
const original = Module._load;
Module._load = function(name, parent, main) {
  if (name.startsWith("@/")) name = path.join(process.cwd(), name.slice(2));
  return original.call(this, name, parent, main);
};
const { chartAnswer, prospectContext } = require("../lib/campaign-platform/prospect-answers.ts");
const { campaignContext, buildAssistantPrompt } = require("../lib/campaign-platform/assistant.ts");
const { tenantToDonors, applyEdit } = require("../lib/campaign-platform/adapter.ts");
const { seatGiftChart } = require("../lib/demo-dashboard/gift-chart-seating.ts");
const person = (name, capacity = 250000, extra = {}) => ({ name, state: "", given: 0, ds: { rating: "A", capacity, source: "sample", confidence: "high" }, ...extra });
let t = { id: "fake", name: "Fictional nonprofit", goal: 5000000, createdAt: "", prospects: [], gifts: [
  { donor: "Committed person", kind: "pledge", amount: 250000, date: null },
], constituents: [
  person("First Fictional Person"), person("Second Fictional Person", 300000),
  person("Higher Person", 1000000), person("Excluded Person", 250000, { excluded: "Do not solicit" }),
  person("Declined Person"), person("Zero Ask Person"), person("Committed person"),
  person("Manual Override Person", 1000000),
] };
let donors = tenantToDonors(t);
for (const [name, patch] of [
  ["Declined Person", { stage: "Declined" }], ["Zero Ask Person", { ask: 0 }],
  ["Manual Override Person", { ask: 250000, solicitor: "Fictional officer" }],
]) t = applyEdit(t, donors.find((d) => d.name === name).cptid, patch);
const question = "How many prospects are in the $250k gift chart level and who are they?";
const ask = (q, campaign = t) => chartAnswer(campaign, [{ role: "user", content: q }]);
const actual = seatGiftChart(t.goal, tenantToDonors(t)).find((s) => s.row.level === 250000);
assert.equal(actual.prospects.length, 3);
for (const amount of ["$250k", "$250,000", "$0.25m", "250 thousand", "250000 dollar"]) {
  const result = ask(question.replace("$250k", amount));
  assert.match(result, /Open prospects: 3/);
  for (const d of actual.prospects) assert.ok(result.includes(d.name));
  assert.doesNotMatch(result, /Excluded Person|Declined Person|Zero Ask Person|Higher Person/);
  assert.match(result, /1 committed donors and 3 open prospects/);
}
assert.equal(ask("How many prospects from Utah are at the $250k gift chart level?"), null);
const committed = ask("Who are the committed donors at the $250k gift chart level?");
assert.match(committed, /Committed donors: 1/); assert.match(committed, /Committed person/);
assert.doesNotMatch(committed, /First Fictional Person/);
assert.match(ask("Who are the prospects at the $123k level?"), /does not have/);
assert.match(ask("Who are prospects at $250k?", { ...t, constituents: [], gifts: [] }), /Open prospects: 0/);
assert.match(ask(question, null), /Open a saved campaign first/);
assert.equal(ask("How should we cultivate prospects at $250k?"), null);
assert.equal(ask("Which prospects above $250k are assigned to Fictional officer?"), null);
assert.match(chartAnswer(t, [{ role: "user", content: question }, { role: "assistant", content: "old" }, { role: "user", content: "Who are they?" }]), /Open prospects: 3/);
const info = prospectContext(t, "What is Manual Override Person's ask?");
assert.match(info, /Manual Override Person/); assert.match(info, /"proposedAsk":250000/);
assert.match(info, /Fictional officer/); assert.doesNotMatch(info, /First Fictional Person/);
const prompt = buildAssistantPrompt([], campaignContext(t), [], info);
assert.match(prompt.system, /"proposedAsk":250000/);
assert.ok(prompt.system.length <= 39000);
const many = { ...t, gifts: [], edits: {}, constituents: Array.from({ length: 150 }, (_, i) => person(`Fictional row ${i}`)) };
const answer = ask(question, many);
assert.match(answer, /Open prospects: 150/); assert.match(answer, /Showing 50 of 150/);
assert.match(prospectContext(many, question), /INCOMPLETE LIST/);
assert.match(campaignContext(t), /Displayed gift chart/);
// Header is product-local, with the exact approved raster, not a global brand replacement.
assert.ok(fs.existsSync("public/brand/catapult-launch.png"));
assert.match(fs.readFileSync("components/campaign-platform-preview.tsx", "utf8"), /alt="Catapult Launch"/);
assert.match(fs.readFileSync("components/bare-route.tsx", "utf8"), /"\/campaign-platform-preview"/);
console.log("PASS saved prospect answers: exact displayed seating, full counts/names, committed distinction, edited/zero asks, declined/excluded records, empty and absent levels, shorthand amounts, follow-ups, bounded partial lists, named-record facts, bounded prompt, isolated approved header");
