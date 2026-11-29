import test from "node:test"; import assert from "node:assert/strict";
import { retrieve, campaignContext, systemPrompt, fallbackAnswer, cleanHistory, TOPICS } from "./assistant";
test("guidance export is clean of names and dollar figures", () => {
  assert.ok(TOPICS.length >= 20);
  const all = JSON.stringify(TOPICS);
  assert.ok(!/\$\s?\d/.test(all)); assert.ok(!/\b(Catapult|JAG|CSNF|PVAS|WCBHC|BAQ|IMAS)\b/.test(all));
});
test("retrieves the right topic", () => {
  assert.ok(retrieve("How many gifts do we need on our gift chart?").slice(0, 2).some((t) => t.topic === "gift chart and gifts needed"));
  assert.equal(retrieve("How should we recruit a campaign chair?")[0].topic, "campaign committee and chair recruitment");
  assert.equal(retrieve("How should we set up multi-year pledge payment schedules?")[0].topic, "pledges and payment schedules");
  assert.deepEqual(retrieve("hello"), []);
});
test("context comes only from the given campaign and handles none", () => {
  assert.match(campaignContext(null), /No campaign/);
  const ctx = campaignContext({ id: "c", name: "Test Org", goal: 1_000_000, createdAt: "", gifts: [{ donor: "A", amount: 50_000, kind: "pledge", date: null }], prospects: [] });
  assert.match(ctx, /Test Org/); assert.match(ctx, /\$1,000,000/); assert.match(ctx, /\$50,000/);
  assert.match(systemPrompt([], ctx), /never claim personal experience/);
});
test("history validation and fallback", () => {
  assert.equal(cleanHistory([]), null); assert.equal(cleanHistory([{ role: "assistant", content: "x" }]), null);
  assert.equal(cleanHistory([{ role: "system", content: "x" }, { role: "user", content: "q" }])!.length, 1);
  assert.match(fallbackAnswer([]), /temporarily unavailable/);
});

test("assistant retains the Studio distinction between committed, cash received and outstanding pledges", () => {
  const ctx = campaignContext({
    id: "fictional", name: "Fictional Org", goal: 1000000, createdAt: "", prospects: [],
    gifts: [
      { donor: "Same donor", amount: 165000, kind: "gift", date: null },
      { donor: "Same donor", amount: 300000, kind: "pledge", date: null },
    ],
  });
  assert.match(ctx, /Total committed \(cash received plus outstanding pledges\): \$465,000/);
  assert.match(ctx, /Cash received: \$165,000/);
  assert.match(ctx, /Outstanding pledges \(not cash received\): \$300,000/);
  assert.doesNotMatch(ctx, /Raised so far/);
  assert.match(systemPrompt([], ctx), /Always distinguish total committed from cash received and outstanding pledges/);
});
