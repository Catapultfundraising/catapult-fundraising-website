// Launch ledger contract: "gift" = cash received; "pledge" = outstanding balance.
// No source row is rewritten. Setup planning figures are deliberately separate.
import type { Gift, TenantRecord } from "./tenant";
import type { GiftChart } from "@/lib/gift-chart";
import { campaignByLevel, type PortalGift } from "@/lib/portal-v2/clients";

export function ledgerTotals(gifts: readonly Gift[]) {
  const received = gifts.filter(g => g.kind === "gift").reduce((n,g) => n + g.amount, 0);
  const outstanding = gifts.filter(g => g.kind === "pledge").reduce((n,g) => n + g.amount, 0);
  return { received, outstanding, committed: received + outstanding };
}

/** Reuse the existing level allocator with Launch's sum-credit contract.
 * Legacy dashboards retain their max(gifts, full pledge) semantics unchanged.
 */
export function launchCampaignByLevel(chart: GiftChart, t: Pick<TenantRecord, "gifts">) {
  const original: PortalGift[] = t.gifts.map((g,id) => ({
    id, cptid: null, donor_name: g.donor, kind: g.kind, amount: g.amount, gift_date: g.date,
  }));
  // The allocator's credit is correct when all sum-credit entries are cash-like.
  // Immediately restore the original item kinds and separate balances on its
  // donor objects (also referenced by levels/below); only projection is changed.
  const result = campaignByLevel(chart, original.map(g => ({ ...g, kind: "gift" })));
  for (const donor of result.donors) {
    donor.items = donor.items.map(item => original[Number(item.id)]);
    donor.gifts = donor.items.filter(g => g.kind === "gift").reduce((n,g) => n + g.amount, 0);
    donor.pledges = donor.items.filter(g => g.kind === "pledge").reduce((n,g) => n + g.amount, 0);
  }
  const totals = ledgerTotals(t.gifts);
  return { ...result, totalGifts: totals.received, totalPledges: totals.outstanding, raised: totals.committed };
}
