import { MAX_GOAL, MIN_GOAL, type GiftChart, type GiftChartRow, type GiftTier, type GiftTierSummary } from "@/lib/gift-chart";

/** Catapult house chart: the $10M template (top 10 gifts = 65%, next 49 = 25%, next 170 = 9%, small gifts = 1%), scaled by goal. 3 prospects per gift. */
const TEMPLATE: { frac: number; gifts: number; tier: GiftTier }[] = [
  { frac: 0.2, gifts: 1, tier: "leadership" }, { frac: 0.1, gifts: 2, tier: "leadership" }, { frac: 0.05, gifts: 3, tier: "leadership" }, { frac: 0.025, gifts: 4, tier: "leadership" },
  { frac: 0.01, gifts: 12, tier: "major" }, { frac: 0.005, gifts: 15, tier: "major" }, { frac: 0.0025, gifts: 22, tier: "major" },
  { frac: 0.001, gifts: 45, tier: "base" }, { frac: 0.0005, gifts: 55, tier: "base" }, { frac: 0.00025, gifts: 70, tier: "base" },
];
const LABELS: Record<GiftTier, string> = { leadership: "Leadership gifts", major: "Major gifts", base: "Broad base", many: "Many smaller gifts" };
const MIN_LEVEL = 1000;

/** Round to a clean gift level: 1, 2.5, 5 or 10 times a power of ten. */
export function niceLevel(x: number): number {
  const p = Math.pow(10, Math.floor(Math.log10(x)));
  const m = x / p;
  const pick = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a));
  return pick * p;
}

export function buildHouseChart(goal: number): GiftChart {
  const g = Math.min(Math.max(Math.round(goal), MIN_GOAL), MAX_GOAL);
  let drafts: { level: number; gifts: number; tier: GiftTier }[] = [];
  for (const t of TEMPLATE) {
    const level = niceLevel(g * t.frac);
    if (level < MIN_LEVEL) continue;
    if (drafts.length && drafts[drafts.length - 1].level === level) drafts[drafts.length - 1].gifts += t.gifts;
    else drafts.push({ level, gifts: t.gifts, tier: t.tier });
  }
  const total = () => drafts.reduce((s, r) => s + r.gifts * r.level, 0);
  // Keep 1% (at least) for the closing "Many" row; trim the broad base first if rounding overshoots.
  for (let guard = 0; guard < 5000 && total() > g * 0.99; guard++) {
    const i = [...drafts].reverse().findIndex((r) => r.gifts > 1);
    if (i < 0) break;
    drafts[drafts.length - 1 - i].gifts -= 1;
  }
  let cumulative = 0;
  const rows: GiftChartRow[] = drafts.map((r) => {
    const value = r.gifts * r.level; cumulative += value;
    return { gifts: r.gifts, level: r.level, value, cumulative, prospects: r.gifts * 3, shareOfGoal: value / g, tier: r.tier };
  });
  const namedTotal = cumulative; const manyValue = g - namedTotal;
  const smallest = drafts.length ? drafts[drafts.length - 1].level : MIN_LEVEL;
  rows.push({ gifts: null, level: null, under: smallest, value: manyValue, cumulative: g, prospects: null, shareOfGoal: manyValue / g, tier: "many" });
  const tiers = (["leadership", "major", "base", "many"] as GiftTier[]).map((tier) => {
    const tr = rows.filter((r) => r.tier === tier); if (!tr.length) return null;
    const value = tr.reduce((s, r) => s + r.value, 0);
    return { tier, label: LABELS[tier], gifts: tier === "many" ? null : tr.reduce((s, r) => s + (r.gifts ?? 0), 0), value, shareOfGoal: value / g };
  }).filter((t): t is GiftTierSummary => t !== null);
  const totalGifts = drafts.reduce((s, r) => s + r.gifts, 0);
  let n = 0, top = 0; for (const r of drafts) { const k = Math.min(r.gifts, 10 - n); if (k <= 0) break; top += k * r.level; n += k; }
  return { goal: g, rows, tiers, totalGifts, totalProspects: totalGifts * 3, namedTotal, manyValue, leadGift: drafts[0]?.level ?? g, topTenShare: top / g, leadershipShare: (tiers.find((t) => t.tier === "leadership")?.value ?? 0) / g };
}
