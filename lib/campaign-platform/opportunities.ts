import type { TenantRecord } from "./tenant";
import { withIdentities, keyOf } from "./identity";
import { ledgerTotals } from "./ledger";

export type OpportunityDecision = {
  fingerprint: string; action: "accept" | "change" | "reject"; amount: number;
  reason: string; reviewedAt: string;
};
/** Exact evidence snapshot, not an identity verification or a willingness score. */
export function campaignOpportunity(t: TenantRecord, cptid: number) {
  const c = (t.constituents?.every(c => c.cptid && c.recordKey) ? t : withIdentities(t)).constituents?.find(c => c.cptid === cptid);
  if (!c) return null;
  const totals = ledgerTotals(t.gifts.filter(g => g.donor === c.name));
  const additional = totals.committed > 0;
  const eligible = !c.excluded && t.edits?.[keyOf(c)]?.stage !== "Declined" && c.ds?.source === "donorsearch" &&
    c.ds.confidence === "high" && Number.isFinite(c.ds.capacity) && c.ds.capacity > 0 && c.ds.capacity <= Number.MAX_SAFE_INTEGER;
  const proposed = eligible ? Math.max(0, Math.round((c.ds!.capacity - totals.committed) * 100) / 100) : 0;
  const evidence = [t.id, t.access?.tenantId ?? "", c.recordKey, c.name, c.profile ?? {}, c.ds ?? null, c.excluded ?? "",
    totals.received, totals.outstanding, t.goal, t.edits?.[keyOf(c)]?.stage ?? (additional ? "Pledged" : "Identified")];
  // Preserve existing additional-gift fingerprints. First-gift review also binds the
  // retained original manual ask; a later edit requires another explicit review.
  if (!additional) evidence.push(t.edits?.[keyOf(c)]?.ask ?? null);
  const fingerprint = JSON.stringify(evidence);
  const saved = t.opportunities?.[keyOf(c)];
  const decision = saved?.fingerprint === fingerprint && ["accept", "change", "reject"].includes(saved.action) &&
    Number.isFinite(saved.amount) && saved.amount >= 0 && saved.amount <= Number.MAX_SAFE_INTEGER &&
    (saved.action !== "accept" || saved.amount === proposed) ? saved : undefined;
  return { c, totals, proposed, fingerprint, decision, additional, reviewed: !!saved, stale: !!saved && !decision,
    accepted: !!decision && decision.action !== "reject" && decision.amount > 0 && eligible };
}
/** Compatibility owner for existing repeat-gift consumers. */
export function additionalOpportunity(t: TenantRecord, cptid: number) {
  const p = campaignOpportunity(t, cptid);
  return p?.additional ? p : null;
}
export function reviewOpportunity(t: TenantRecord, cptid: number, fingerprint: string,
  action: OpportunityDecision["action"], amount: number, reason: string): TenantRecord {
  const p = campaignOpportunity(t, cptid);
  if (!p || p.fingerprint !== fingerprint) throw new Error("Evidence changed. Review the current proposal again.");
  if (!["accept", "change", "reject"].includes(action) ||
    (action !== "reject" && (!p.proposed || p.c.excluded))) throw new Error("No eligible proposal to review.");
  if (!Number.isFinite(amount) || amount < 0 || amount > Number.MAX_SAFE_INTEGER ||
    (action !== "reject" && amount <= 0) || (action === "accept" && amount !== p.proposed) ||
    (action !== "accept" && !reason.trim())) throw new Error("Enter an amount and review reason.");
  return { ...t, opportunities: { ...t.opportunities, [keyOf(p.c)]: {
    fingerprint, action, amount: action === "reject" ? 0 : amount, reason: reason.trim().slice(0, 2000),
    reviewedAt: new Date().toISOString(),
  } } };
}
