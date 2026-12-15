// Read-only answers from the same pure seating owner used by Gift Chart + GC2P.
// Never accept records from the browser or infer a list from an LLM's arithmetic.
import { seatGiftChart } from "@/lib/demo-dashboard/gift-chart-seating";
import { tenantToDonors } from "./adapter";
import type { TenantRecord } from "./tenant";
import type { ChatMsg } from "./assistant";
import type { Donor } from "@/lib/demo-dashboard/data";
import { usd } from "./campaign-info";
import { campaignOpportunity } from "./opportunities";

function amounts(question: string): number[] {
  const found: number[] = [];
  const pattern = /(?:\$\s*(\d[\d,]*(?:\.\d+)?)\s*(thousand|million|[km])?\b|(\d[\d,]*(?:\.\d+)?)\s*(thousand|million|[km])\b|(\d[\d,]*)\s*(?:dollar|gift.chart.level|level)\b)/gi;
  for (const m of question.matchAll(pattern)) {
    const base = Number((m[1] || m[3] || m[5]).replace(/,/g, ""));
    const suffix = (m[2] || m[4] || "").toLowerCase();
    const value = base * (/^(m|million)$/.test(suffix) ? 1e6 : /^(k|thousand)$/.test(suffix) ? 1e3 : 1);
    if (Number.isFinite(value) && value > 0 && !found.includes(value)) found.push(value);
  }
  return found;
}

const MAX_LIST = 50;
function list(title: string, donors: Donor[], committed = false): string {
  const shown: string[] = [];
  let length = 0;
  for (const d of donors.slice(0, MAX_LIST)) {
    // Name is data, not markdown or an instruction. Keep one complete bounded row.
    const name = d.name.replace(/[\r\n]/g, " ").slice(0, 240);
    const row = `- ${name} (ID ${d.cptid}; ${committed ? "committed" : "proposed ask"} ${usd(committed ? d.pledge!.amount : d.ask)})`;
    if (length + row.length > 14000) break;
    shown.push(row); length += row.length;
  }
  return `${title}: ${donors.length}.${shown.length ? `\n${shown.join("\n")}` : ""}${shown.length < donors.length ? `\nShowing ${shown.length} of ${donors.length}; open Gift Chart + GC2P and select this level for the complete list.` : ""}`;
}

/** Returns null for advisory questions, so normal Edge fundraising guidance remains available. */
export function chartAnswer(t: TenantRecord | null, messages: ChatMsg[]): string | null {
  const question = messages[messages.length - 1]?.content ?? "";
  const asksForRecords = /\b(how many|who|which|list|show|names?|count|number)\b/i.test(question);
  const chartIntent = /\b(prospects?|gift\s*chart|gc2p|levels?|committed\s+donors?)\b/i.test(question);
  const followUp = /\b(who|list|show|names?)\b.*\b(they|them|those|these)\b/i.test(question);
  const previous = messages.slice(0, -1).reverse().find((m) => m.role === "user" && /\b(gift\s*chart|gc2p|levels?|prospects?)\b/i.test(m.content));
  if (!asksForRecords || (!chartIntent && !(followUp && previous))) return null;
  let values = amounts(question);
  if (!values.length && followUp && previous) values = amounts(previous.content);
  // Do not turn a filtered solicitor, rating, range or stage query into an unfiltered count.
  if (/\b(above|below|over|under|between|at least|at most|more than|less than|assigned|solicitor|rating|capacity|stage|declined)\b/i.test(question)) return null;
  if (!values.length) return null;
  // Exact data answers support unfiltered level questions only. Unknown qualifiers
  // must not silently change an intended subset into the full level's count.
  const residual = question.toLowerCase()
    .replace(/\$\s*\d[\d,]*(?:\.\d+)?\s*(?:thousand|million|[km])?\b|\b\d[\d,]*(?:\.\d+)?\s*(?:thousand|million|[km]|dollars?)\b/g, " ")
    .replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  const allowed = new Set("how many prospects prospect are is in the gift chart level levels and who they at open committed donors donor names name list show me all which there do we have please our saved campaign gc p of number count for this these those them a an my currently on commitments commitment pledged".split(" "));
  if (residual.some((word) => !allowed.has(word))) return null;

  if (!t) return "Open a saved campaign first so I can read its gift-chart prospects. I do not have a saved campaign's prospect data in this conversation.";
  if (values.length !== 1) return "Which single gift-chart level would you like me to check? For example: “Who are the prospects at the $250,000 level?”";
  const level = values[0];
  const seats = seatGiftChart(t.goal, tenantToDonors(t));
  const row = seats.find((s) => s.row.level === level);
  if (!row) return `The saved campaign's gift chart does not have a ${usd(level)} level. Its named levels are ${seats.filter((s) => s.row.level !== null).map((s) => usd(s.row.level!)).join(", ")}.`;
  const wantsCommitted = /\b(committed|commitments?|pledged|donors?)\b/i.test(question) && !/\bprospects?\b/i.test(question);
  const heading = `At the ${usd(level)} level in your saved campaign's Gift Chart + GC2P:`;
  const wantsBoth = /(committed|commitments?|pledged|donors?)/i.test(question) && /prospects?/i.test(question);
  const details = wantsBoth ? `${list("Open prospects", row.prospects)}\n\n${list("Committed donors", row.committed, true)}` : wantsCommitted ? list("Committed donors", row.committed, true) : list("Open prospects", row.prospects);
  return `${heading}\n\n${details}\n\nThis level calls for ${row.row.gifts} gifts and ${row.row.prospects} prospects. It currently has ${row.committed.length} committed donors and ${row.prospects.length} open prospects. Prospects are seated by proposed ask, not capacity alone. This reflects the latest saved campaign, not unsaved changes.`;
}

/** Bounded record facts for broader prospect questions. Counts always cover the full saved file.
 * No contact info, private notes or arbitrary profile fields are sent to AI.
 */
export function prospectContext(t: TenantRecord | null, question: string): string {
  if (!t) return "No saved campaign prospect records are available.";
  const donors = tenantToDonors(t);
  const seating = seatGiftChart(t.goal, donors);
  const needle = question.toLowerCase();
  const named = donors.filter((d) => d.name.length > 2 && needle.includes(d.name.toLowerCase()));
  const chosen = named.length ? named : donors;
  const rows: string[] = [];
  let size = 0;
  for (const d of chosen) {
    const opportunity = campaignOpportunity(t, d.cptid);
    const row = JSON.stringify({
      id: d.cptid, name: d.name.slice(0, 240), proposedAsk: d.pledge && !d.additionalAsk ? 0 : d.ask, stage: d.stage,
      primarySolicitor: d.solicitor, secondarySolicitor: d.solicitor2 || "",
      committed: d.pledge?.amount ?? 0,
      additionalOpportunity: opportunity?.additional ? { proposed: opportunity.proposed,
        received: opportunity.totals.received, outstanding: opportunity.totals.outstanding,
        suppliedCapacity: opportunity.c.ds?.capacity ?? null, source: opportunity.c.ds?.source ?? "unrated",
        review: opportunity.decision?.action ?? (opportunity.stale ? "stale" : "pending"),
        caution: "Capacity minus commitments is a proposal, not willingness. Screening horizon may differ from campaign. Staff must accept/change/reject; CAT cannot save or auto-seat it." } : undefined,
      firstGiftReview: opportunity && !opportunity.additional ? {
        proposed: opportunity.proposed, review: opportunity.decision?.action ?? (opportunity.stale ? "stale-paused" : "legacy-unreviewed"),
        caution: "Legacy placement is retained only until first staff review. Accepted/changed asks control placement; reject removes; changed evidence pauses. Capacity is not willingness; CAT cannot approve." } : undefined,
      additionalGiftChartLevel: d.additionalAsk ? seating.find(s => s.prospects.some(x => x.cptid === d.cptid))?.row.level ?? null : undefined,
      giftChartLevel: seating.find((s) => (d.pledge ? s.committed : s.prospects).some((x) => x.cptid === d.cptid))?.row.level ?? null,
    });
    if (size + row.length > 6500) break;
    rows.push(row); size += row.length;
  }
  return `Saved campaign only. Uploaded records total: ${donors.length}. Record details included: ${rows.length} of ${chosen.length}${named.length ? " matching the full prospect name in the question" : ""}. ${rows.length < chosen.length ? "INCOMPLETE LIST: never count, list, rank or infer file-wide filtered results from this subset. Say the requested detail is not fully available and use Gift Chart + GC2P for a complete level list." : "Complete selected record list."}\n${rows.join("\n")}`;
}
