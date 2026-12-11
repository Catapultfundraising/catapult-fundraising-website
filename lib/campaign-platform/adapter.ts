import { contactRestrictions } from "./contact-preferences";
// Tenant adapter: turns one client's TenantRecord into the Donor[] shape the shared dashboard components read.
// Pure and tenant-local: it only ever sees the record it is given. Manual edits and notes are layered on top and always win.
import type { Donor, Gift, Pledge, Stage } from "@/lib/demo-dashboard/data";
import { STAGES } from "@/lib/demo-dashboard/data";
import { prospectsOf, type Constituent, type TenantNote, type TenantRecord } from "./tenant";

import { ledgerTotals } from "./ledger";
import { campaignOpportunity } from "./opportunities";
import { keyOf, newRecordKey, withIdentities } from "./identity";
export { CPTID_BASE, keyOf } from "./identity";
const capLabel = (c: number) => (c >= 1e6 ? `$${c / 1e6}M+` : c >= 1e3 ? `$${Math.round(c / 1e3)}K+` : c > 0 ? `$${c}` : "Not rated");
const RATING_NAMES: Record<string, string> = { A: "A", B: "B", C: "C", D: "D", E: "E", F: "F", G: "G" };

export function tenantToDonors(t: TenantRecord): Donor[] {
  const list = withIdentities(t).constituents ?? [];
  const caps = new Map(prospectsOf(t).map((p) => [p.name, p]));
  return list.map((c) => {
    const cptid = c.cptid!;
    const k = keyOf(c);
    const e = t.edits?.[k] ?? {};
    const mine = t.gifts.filter((g) => g.donor === c.name);
    const gifts: Gift[] = c.lifetime && c.lifetime > 0 ? [{ date: "", amount: c.lifetime, kind: "Prior giving" }] : [];
    let pledge: Pledge | null = null;
    if (mine.length) {
      const { committed: amount } = ledgerTotals(mine);
      const first = mine.map((g) => g.date ?? "").filter(Boolean).sort()[0] ?? "";
      const payments = mine.filter((g) => g.kind === "gift").map((g) => ({ date: g.date ?? "", amount: g.amount }));
      pledge = { amount, date: first, years: 1, payments };
    }
    const p = c.profile ?? {};
    const contact = contactRestrictions(p.dnc, c.excluded, p.deceased);
    const open = !c.excluded && caps.get(c.name);
    const defaultAsk = open && !pledge ? open.capacity : 0;
    const opportunity = campaignOpportunity(t, cptid);
    const ask = opportunity?.accepted ? opportunity.decision!.amount :
      opportunity && !opportunity.additional && opportunity.reviewed ? 0 : e.ask ?? defaultAsk;
    const stage = (STAGES as readonly string[]).includes(e.stage ?? "") ? (e.stage as Stage) : pledge ? "Pledged" : "Identified";
    const flags: string[] = [];
    if (contact.blocked.length) flags.push(`Contact: do not ${contact.blocked.join(", ")}`);
    if (contact.review) flags.push("Contact: preferences need staff review before outreach");
    if (c.ds?.source === "sample") flags.push("Fictitious sample rating · not screened or approved");
    if (!p.email) flags.push("Missing email");
    if (c.excluded) flags.push(c.excluded);
    if (c.ds?.confidence === "review") flags.push("Check rating match");
    if (opportunity && !opportunity.additional) flags.push(opportunity.stale ? "Ask review paused: evidence changed" :
      opportunity.decision ? `Staff ask review: ${opportunity.decision.action}` : "Legacy/unreviewed placement retained");
    const capacity = c.ds?.capacity ?? 0;
    return {
      cptid, name: c.name, type: /foundation|trust|fund\b/i.test(c.name) ? "Foundation" : /\b(inc|llc|corp|company|bank)\b/i.test(c.name) ? "Corporation" : "Individual",
      city: [p.city, c.state].filter(Boolean).join(", "), email: contact.blocked.includes("email") ? "" : p.email ?? "", phone: contact.blocked.includes("call") ? "" : p.homePhone || p.cell || "",
      stage, solicitor: e.solicitor ?? "", solicitor2: e.solicitor2 ?? "", capacity, capacityLabel: capLabel(capacity),
      rating: c.ds?.source === "sample" ? "Sample · not screened" : c.ds ? `${RATING_NAMES[c.ds.rating] ?? c.ds.rating}` : "Not rated", ask: c.excluded ? 0 : ask,
      additionalAsk: opportunity?.additional && opportunity.accepted || undefined,
      gifts, pledge, notes: [...(t.notes?.[k] ?? [])].sort((a, b) => b.date.localeCompare(a.date)), flags,
    };
  });
}

/** Solicitor names available for assignment: everyone already assigned plus what the client types. */
export function solicitorNames(donors: Donor[]): string[] {
  return [...new Set(donors.flatMap((d) => [d.solicitor, d.solicitor2 ?? ""]).filter(Boolean))].sort();
}

export function applyEdit(t: TenantRecord, cptid: number, patch: { solicitor?: string; solicitor2?: string; ask?: number; stage?: string }): TenantRecord {
  t = withIdentities(t);
  const c = t.constituents?.find((c) => c.cptid === cptid); if (!c) return t;
  const k = keyOf(c);
  return { ...t, edits: { ...(t.edits ?? {}), [k]: { ...(t.edits?.[k] ?? {}), ...patch } } };
}
export function applyNotes(t: TenantRecord, cptid: number, notes: TenantNote[]): TenantRecord {
  t = withIdentities(t);
  const c = t.constituents?.find((c) => c.cptid === cptid); if (!c) return t;
  return { ...t, notes: { ...(t.notes ?? {}), [keyOf(c)]: notes } };
}
/** Manual people and gifts are appended, never replacing imported rows. */
export function addPerson(t: TenantRecord, name: string, extra: { city?: string; email?: string; ask?: number; solicitor?: string }): TenantRecord {
  t = withIdentities(t);
  const n = name.trim(); if (!n || (t.constituents ?? []).some((c) => c.name.toLowerCase() === n.toLowerCase())) return t;
  let manualId = `manual-${t.nextCptid!}`;
  while (t.constituents!.some((c) => c.profile?.id?.trim().toLowerCase() === manualId)) manualId += "-manual";
  const c: Constituent = { cptid: t.nextCptid!, recordKey: newRecordKey(t.constituents!, t.nextCptid!), name: n, state: "", given: 0, manual: true, profile: { ...(extra.city ? { city: extra.city } : {}), ...(extra.email ? { email: extra.email } : {}), id: manualId } };
  const out = { ...t, nextCptid: t.nextCptid! + 1, constituents: [...(t.constituents ?? []), c] };
  const cptid = c.cptid!;
  return applyEdit(out, cptid, { ...(extra.ask ? { ask: extra.ask } : {}), ...(extra.solicitor ? { solicitor: extra.solicitor } : {}) });
}
export function addGift(t: TenantRecord, donor: string, amount: number, kind: "gift" | "pledge", date: string | null): TenantRecord {
  t = withIdentities(t);
  if (!(amount > 0) || !(t.constituents ?? []).some((c) => c.name === donor)) return t;
  return { ...t, gifts: [...t.gifts, { origin: "manual", donor, amount, kind, date }], constituents: (t.constituents ?? []).map((c) => (c.name === donor ? { ...c, given: c.given + amount } : c)) };
}
