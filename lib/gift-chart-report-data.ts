import type { GiftChart, GiftChartRow, GiftTier } from "./gift-chart";

/** Presentation-only summaries of caller-supplied authoritative rows. Never builds/reseats a chart. */
export function summarizeGiftChartRows(goal: number, rows: GiftChartRow[]): GiftChart {
  const named = rows.filter(row => row.level !== null);
  const totalGifts = named.reduce((sum, row) => sum + (row.gifts ?? 0), 0);
  const namedTotal = named.reduce((sum, row) => sum + row.value, 0);
  const manyValue = rows.filter(row => row.level === null).reduce((sum, row) => sum + row.value, 0);
  const labels: Record<GiftTier, string> = { leadership: "Leadership gifts", major: "Major gifts", base: "Broad base", many: "Many smaller gifts" };
  const tiers = (["leadership", "major", "base", "many"] as GiftTier[]).flatMap(tier => {
    const group = rows.filter(row => row.tier === tier);
    if (!group.length) return [];
    const value = group.reduce((sum, row) => sum + row.value, 0);
    return [{ tier, label: labels[tier], gifts: tier === "many" ? null : group.reduce((sum, row) => sum + (row.gifts ?? 0), 0), value, shareOfGoal: value / goal }];
  });
  let remaining = 10, topTen = 0;
  for (const row of named) {
    const take = Math.min(remaining, row.gifts ?? 0);
    topTen += take * (row.level ?? 0);
    remaining -= take;
  }
  return { goal, rows, tiers, totalGifts, totalProspects: named.reduce((sum, row) => sum + (row.prospects ?? 0), 0), namedTotal, manyValue, leadGift: named[0]?.level ?? 0, topTenShare: topTen / goal, leadershipShare: (tiers.find(tier => tier.tier === "leadership")?.value ?? 0) / goal };
}
