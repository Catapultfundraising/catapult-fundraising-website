import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_INFO, withInfo, generateCase, generateFaq, missing, suggestFacts, coverage, websiteHtml, tally, surveyScript } from "./campaign-info";

const info = withInfo({ orgName: "Alder House", mission: "Shelter for families.", story: "Alder House has served families since 1990.", need: "Families wait months for shelter.", impact: ["412 families housed in 2025."], projectName: "Room to Grow", project: "Build 20 new family rooms.", budget: [{ label: "Construction", amount: 3000000 }], leadership: [{ name: "Pat Lee", role: "Chair", bio: "Former mayor." }], contactName: "Sam", contactEmail: "sam@example.invalid", naming: [{ name: "Garden", amount: 100000 }] });

test("empty info flags everything and invents nothing", () => {
  const c = generateCase(withInfo(), 1_000_000);
  assert.ok(JSON.stringify(c).includes("[ADD:"));
  assert.ok(missing(withInfo()).length >= 8);
  assert.ok(generateFaq(withInfo(), 0).every((f) => f.a.length > 0));
});
test("case and FAQ use only entered facts and the goal-sized chart", () => {
  const c = generateCase(info, 3_000_000); const t = JSON.stringify(c);
  assert.ok(t.includes("412 families") && t.includes("$3,000,000") && t.includes("Pat Lee"));
  const faq = generateFaq(info, 3_000_000);
  assert.ok(faq.find((f) => f.q.startsWith("How many gifts"))!.a.includes("lead gift"));
  assert.ok(faq.find((f) => f.q.includes("naming"))!.a.includes("Garden"));
  assert.deepEqual(missing(info), []);
});
test("document facts are suggestions only", () => {
  const s = suggestFacts([{ name: "a.txt", text: "We served 3,200 students in 2025 across 14 schools. Short one 5. No digits here at all in this sentence for sure." }], []);
  assert.equal(s.length, 1); assert.equal(info.facts.length, 0);
});
test("coverage shows gifts and prospects needed and the gap", () => {
  const c = coverage(3_000_000, {}, {});
  const row = c.find((r) => r.level === c[1].level)!; const L = row.level; void L; assert.equal(row.prospectsNeeded, row.giftsNeeded * 3); assert.equal(row.gap, row.prospectsNeeded);
});
test("website has no private data, hides unfinished sections, thermometer optional", () => {
  const h = websiteHtml(info, 3_000_000, 600000, true);
  assert.ok(h.includes("20%") && h.includes("mailto:sam@example.invalid") && !h.includes("[ADD:"));
  assert.ok(!websiteHtml(info, 3_000_000, 600000, false).includes("class=\"bar\""));
  assert.ok(!websiteHtml(withInfo({ orgName: "X" }), 1000000, null, false).includes("[ADD:"));
});
test("survey tally counts choices incl multi", () => {
  const i = withInfo({ ...info, survey: { questions: withInfo().survey.questions, responses: [{ id: "1", who: "A", date: "", answers: { q2: "Yes", q4: "Other|Community need" } }, { id: "2", who: "B", date: "", answers: { q2: "Yes" } }] } });
  const t = tally(i); assert.equal(t.find((x) => x.q.id === "q2")!.counts.Yes, 2); assert.equal(t.find((x) => x.q.id === "q4")!.counts.Other, 1);
  assert.ok(surveyScript(i).includes("1. How would you describe"));
});
