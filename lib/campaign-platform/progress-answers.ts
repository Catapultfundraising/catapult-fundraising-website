// Standalone saved-campaign answers only. No employee max-credit math or chat-carried filters.
import type { TenantRecord } from "./tenant";
import { ledgerTotals } from "./ledger";
import { launchMoney } from "./us-currency";

const clarification = "I can show saved whole-campaign progress, cash received, or the outstanding pledge balance. I cannot apply dates, donor or solicitor filters, comparisons, or forecasts to that answer here. Please ask one complete question, such as “What is our campaign progress?”";
const saved = "These are saved campaign amounts. Unsaved changes, planning estimates, proposed asks and historical giving are not included.";

export function progressAnswer(t: TenantRecord | null, question: string): string | null {
  const q = question.trim().toLowerCase().replace(/\s+/g, " ").replace(/[?!.]+$/, "");
  let kind: "progress" | "cash" | "outstanding" | null = null;
  if (/^(?:what(?: is|'s) (?:our|the|my) campaign progress|show(?: me)? (?:our|the|my) campaign progress|campaign progress|how much have we raised)$/.test(q)) kind = "progress";
  else if (/^(?:how much cash have we received|how much cash has (?:our|the) campaign received|what(?: is|'s) (?:our|the) cash received(?: total)?|show(?: me)? (?:our|the) cash received)$/.test(q)) kind = "cash";
  else if (/^(?:what(?: is|'s) (?:our|the) outstanding pledge balance|how much is (?:still due|outstanding) on (?:our )?pledges|show(?: me)? (?:our|the) outstanding pledge balance)$/.test(q)) kind = "outstanding";
  if (!kind) {
    // "Committed donors" belongs to the existing exact chart owner, not progress.
    const progressLike = /\b(?:progress|cash|outstanding|received|pledge balance|total committed|campaign commitments?)\b|\b(?:how much|total).*\b(?:raise|raised|raising|committed|pledges?)\b|\b(?:will|forecast|projection|predict)\b.*\b(?:goal|campaign|pledges?)\b|\b(?:percentage|percent|remaining|gap)\b.*\bgoal\b/.test(q);
    const amountRequest = /\b(?:how much|how many)\b|\bwhat (?:is|are|was|were) (?!(?:the )?(?:best|good|effective)\b)|(?:^|[,;:]|\band )\s*(?:show me|give me|tell me|report)\b/.test(q);
    const savedExplanation = /^(?:explain|help(?: me)? (?:understand|review)|summarize|describe)\b/.test(q) &&
      /\b(?:our|my|we|campaign's|20\d{2}|last year|this year|last month|this month)\b/.test(q);
    // A friendly advice prefix cannot hide a qualified or compound saved-amount request.
    // "show" inside "How can we show..." is an action, not a numeric data clause.
    const advice = /^(?:how (?:do|can|should|could|would|to)\b|what (?:should|are (?:good|best))\b|help\b|explain\b|why\b|(?:how|what) about (?:writing|drafting|creating|planning|thanking|recruiting|training|explaining|improving)\b)/.test(q);
    if (advice && !(progressLike && (amountRequest || savedExplanation))) return null;
    // Complete chart requests are resolved by the existing chart owner before this broad guard.
    // Remaining short refinements have no signed scope; never infer a year/city/subset.
    const unsignedFollowup = /^(?:and\b|what about\b|how about\b|same\b|those\b|them\b|that\b)/.test(q);
    return progressLike || unsignedFollowup ? clarification : null;
  }
  if (!t) return "Open a saved campaign first so I can check its campaign progress, cash received and outstanding pledge balance.";
  if (!Array.isArray(t.gifts) || t.gifts.some(g => !g || !["gift","pledge"].includes(g.kind) || typeof g.amount !== "number" || !Number.isFinite(g.amount)))
    return "I cannot confirm the saved campaign amounts. Please review the campaign ledger before asking again.";
  const totals = ledgerTotals(t.gifts);
  if (![totals.received, totals.outstanding, totals.committed].every(Number.isFinite) ||
      kind === "progress" && (typeof t.goal !== "number" || !Number.isFinite(t.goal) || t.goal <= 0))
    return "I cannot confirm the saved campaign amounts and goal. Please review them before asking again.";
  if (kind === "cash") return `${launchMoney(totals.received)} has been received in cash. The ${launchMoney(totals.outstanding)} still due on pledges is separate and is not cash received.\n\n${saved}`;
  if (kind === "outstanding") return `${launchMoney(totals.outstanding)} is still due on pledges. This is the remaining outstanding balance, not the original face value of pledges; ${launchMoney(totals.received)} has been received in cash.\n\n${saved}`;
  return `Your saved campaign has ${launchMoney(totals.committed)} committed toward its ${launchMoney(t.goal)} goal. That includes ${launchMoney(totals.received)} received in cash and ${launchMoney(totals.outstanding)} still due on pledges.\n\n${saved}`;
}
