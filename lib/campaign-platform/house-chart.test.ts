import test from "node:test"; import assert from "node:assert/strict";
import { buildHouseChart } from "./house-chart";
test("$10M matches the house chart", () => {
  const c = buildHouseChart(10_000_000);
  assert.equal(c.totalGifts, 229); assert.equal(c.totalProspects, 687);
  assert.equal(c.rows[0].level, 2_000_000); assert.equal(Math.round(c.topTenShare * 100), 65);
  assert.deepEqual(c.tiers.map((t) => Math.round(t.shareOfGoal * 100)), [65, 25, 9, 1]);
});
test("other goals stay coherent", () => {
  for (const goal of [750_000, 1_000_000, 3_000_000, 5_000_000, 12_000_000, 25_000_000]) {
    const c = buildHouseChart(goal);
    assert.ok(c.manyValue >= goal * 0.0099, String(goal)); assert.equal(Math.round(c.rows.reduce((s, r) => s + r.value, 0)), goal);
    assert.ok(c.topTenShare > 0.55 && c.topTenShare < 0.8, `${goal} ${c.topTenShare}`);
  }
});
