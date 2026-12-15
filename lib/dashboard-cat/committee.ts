import type { Plan, ReadPlan } from "./semantic";
import { portfolioAsk, portfolioModel, type PortfolioAskRow } from "@/lib/portal-v2/portfolio";

/** Shared terminology, not a new source or a global replacement of "committee". */
export const COMMITTEE_CONTRACT = `CAMPAIGN COMMITTEE / SOLICITORS:
For membership, roster, count or per-entry assignment workload, campaign committee means the dashboard's saved solicitor entries with current effective primary OR secondary assignments: {"operation":"solicitors"} ONLY. This fixed operation has no filters, fields, sort or paging. It returns exact Portfolio labels and native prospect/primary/secondary counts. Labels may combine names or roles: distinct entries are NOT a verified headcount of individual members. No complete zero-assignment registry exists.
Examples: "Who is on our campaign committee?", "Who are our solicitors?", "How many committee members do we have?", "How many prospects does each committee member have?" => solicitors, never query/progress/knowledge.
"How many prospects are assigned to each portfolio?" and "How many donors are assigned to every portfolio?" ask for per-portfolio workloads => solicitors, not prospect rows.
"Which prospects are assigned to the committee?" => query with assigned eq true in an AND group, once per prospect, all statuses. This asks for PROSPECTS, not roster entries.
"Which prospects are assigned to Alex Example?" => query with an OR group of exactly solicitor eq "Alex Example" and solicitor2 eq "Alex Example". Preserve the exact name; do not guess or broaden to all assigned prospects. Unknown names must not become all prospects.
"Who is the solicitor/committee connection for this prospect?" => selected details showing solicitor AND solicitor2. Named prospect connections retain their exact identity.
"How do I assign a committee member?" or generic committee recruiting/training advice => knowledge, no roster needed. A quoted literal notes search mentioning committee stays a notes query, not roster.
Official roles/chairs, contact emails/phones, committee personal giving, zero-assignment members, explicit Board/Committee giving-tab membership and roster subsets by status/city/capacity/giving/role are NOT supported by solicitors. Do not substitute campaign/prospect totals. Preserve every restriction or return clarify/unsupported. Dependent "their prospects" needs an exact name or valid signed query context; roster prose is not a signed selection. Never repair or accept a wrong-entity candidate.`;

// Deliberately bounded recognizers: an execution denial fence, not an NL planner.
// In particular, accepting solicitors requires a complete supported roster form;
// an unrecognized extra clause can never silently disappear into a full roster.
const committee = "(?:(?:our|the|my)\\s+)?(?:campaign\\s+committee(?:\\s+members?)?|committee\\s+members?|solicitors?)";
const supportedRoster = [
  `how many (?:prospects|donors) are assigned to (?:each|every) portfolio`,
  `who (?:is|are) (?:on|in) ${committee}`,
  `who are ${committee}`,
  `(?:list|show|name)(?: me)? ${committee}(?: roster| names)?`,
  `(?:list|show)(?: me)? (?:the |our )?(?:campaign committee|solicitor) roster`,
  `how many ${committee}(?: (?:do we have|are there))?`,
  `how many prospects (?:does each|has each) (?:campaign committee member|committee member|solicitor) (?:have|been assigned)`,
  `(?:show|list)(?: me)? (?:the |our )?(?:campaign committee|committee member|solicitor) (?:workload|assignment summary)`,
].map(s => new RegExp(`^(?:please )?${s}$`, "i"));
const clean = (s: string) => s.trim().replace(/[?.!]+$/, "").replace(/\s+/g, " ");
const same = (a: string, b: string) => a.trim().toLocaleLowerCase("en-US") === b.trim().toLocaleLowerCase("en-US");
const withoutQuotes = (q: string) => q.replace(/["“][^"”]*["”]|'[^']*'/g, "");
const namedAssignment = (q: string) => {
  // A phrase inside a literal notes search is data, not an assignment request.
  if (!/\bprospects?\b.*\bassigned to\b/i.test(withoutQuotes(q))) return null;
  const match = /\bprospects?\b.*\bassigned to (?:(?:the |our )?(?:campaign )?(?:committee member|solicitor) )?(.+)$/i.exec(q.trim().replace(/[?.!]+$/, "").trim());
  if (match) match[1] = match[1].replace(/^["“](.*)["”]$|^'(.*)'$/, (_, a, b) => a ?? b);
  return match;
};

/** Complete collective assignment questions compile BEFORE planning. Donors
 * here are prospect records; portfolio assignment is the native assigned flag
 * (effective primary OR secondary, once per prospect). Per-entry workloads
 * ("each/every portfolio") and any unconsumed qualifier stay with other owners. */
export function assignedProspectRequest(raw: string): ReadPlan | null {
  if (raw.length > 2000 || /[\u0000-\u001f\u007f]/.test(raw)) return null;
  const q = clean(raw);
  const who = "(?:donors|prospects|people|prospect records)";
  const place = "(?: (?:to|in) (?:a |any |our |the )?(?:portfolios?|solicitors?|campaign committee|committee))";
  const state = `(?:(?:are|have been) (?:currently )?assigned${place}?|are (?:currently )?in (?:a |any |our )?portfolios?|(?:have|has) (?:a |an )?(?:portfolio|solicitor) assignment)`;
  const count = new RegExp(`^(?:please )?how many ${who} ${state}(?: and (?:list|show) their names)?$`, "i").exec(q);
  // A display tail refers to the explicit prospect subject, not a previous
  // selection. Consume both clauses together; never strip unknown suffixes.
  const display = "(?:,? and who (?:are they|is each prospect) assigned to| and their (?:solicitors|portfolio assignments)| with their (?:solicitors|primary and secondary solicitors))";
  const attributive = `(?:what|which|who) are (?:the |our |all |all the )?(?:currently )?assigned ${who}`;
  const predicate = `(?:what|which) ${who} ${state}`;
  const listing = `(?:list|show)(?: me)?(?: the| all| all the)? (?:${who}(?: (?:who|that) ${state}| (?:currently )?assigned${place}?)|(?:currently )?assigned ${who})`;
  const rows = new RegExp(`^(?:please )?(?:${attributive}|${predicate}|who (?:is|are) (?:currently )?(?:assigned (?:to|in)|in) (?:a |any |our |the )?portfolios?|${listing})(?:${display})?$`, "i").exec(q);
  if (!count && !rows) return null;
  const output = count ? (/ and (?:list|show) their names$/i.test(q) ? "both" : "count") : "rows";
  return { operation: "query", scope: "all", output, fields: ["name", "solicitor", "solicitor2"],
    groups: [{ mode: "and", filters: [{ field: "assigned", op: "eq", value: true }] }],
    sort: [{ field: "name", direction: "asc" }], offset: 0, limit: 25 };
}

type NamedPortfolioRequest = { kind: "supported"; plan: ReadPlan } | { kind: "blocked"; reason: string } | { kind: "other" };
const exactEntryReason = "Please clarify the exact saved solicitor entry. That name does not match an entry with current assignments; this does not establish zero-assignment committee membership.";
/** Complete, intentionally small request grammar. Runs BEFORE planning, never
 * repairs a model candidate. Unconsumed assignment clauses fail closed. */
export function namedPortfolioRequest(question: string): NamedPortfolioRequest {
  // Reuse the whole-input collective interpretation before inferring a label.
  if (assignedProspectRequest(question)) return { kind: "other" };
  const metadata = withoutQuotes(question);
  if (!/\bprospects?\b.*\bassigned to\b/i.test(metadata) ||
      /^(?:how\b(?!\s+many)|where\b|what\s+(?:should|are\s+(?:best|good))\b|help\b)/i.test(metadata.trim()))
    return { kind: "other" };
  const blocked: NamedPortfolioRequest = { kind: "blocked", reason: "Use a complete named assignment question with one exact saved solicitor entry and no extra conditions. Status, city, giving, selection, extra columns and other clauses cannot be omitted. Quote compound saved labels." };
  if (question.length > 2000 || /[\u0000-\u001f\u007f]/.test(question)) return blocked;
  // Strip sentence punctuation only OUTSIDE a quoted literal; preserve all
  // internal label bytes (including compound role/name strings).
  const q = question.trim().replace(/[?!.]+$/, "").trim();
  const m = /^(?:please\s+)?(which prospects are|how many prospects are|(?:list|show)(?: me)?(?: the)? prospects(?: that are)?) assigned to (.+)$/i.exec(q);
  if (!m) return blocked;
  let name = m[2].replace(/^(?:(?:the |our )?(?:campaign )?(?:committee member|solicitor) )/i, "");
  // Collective requests retain their existing assigned=true semantics.
  if (/^(?:(?:the |our )?(?:campaign committee|committee|solicitors?)|(?:each|every) portfolio|(?:a |any |our |the )?portfolios?)$/i.test(name)) return { kind: "other" };
  const quoted = /^(?:"([^"]+)"|“([^“”]+)”|'([^']+)')$/.exec(name);
  if (quoted) name = quoted[1] ?? quoted[2] ?? quoted[3];
  else if (!/^[\p{L}\p{N}][\p{L}\p{N} .'\u2019-]*$/u.test(name) ||
      /\b(?:and|or|in|with|without|from|for|who|whose|only|except|but|where|having|include|including|sorted|sort|offset|limit|selected|current|this|that|these|those|them|their|the|our|my|all|assigned|capacity|status|giving|email|phone)\b/i.test(name))
    return blocked;
  if (!name.trim() || name !== name.trim() || name.length > 160 ||
      /^(?:them|they|him|her|me|us|everyone|anyone|all|unassigned|needs assignment review)$/i.test(name)) return blocked;
  return { kind: "supported", plan: {
    operation: "query", scope: "all", output: /^how many/i.test(m[1]) ? "count" : "rows",
    fields: ["name", "solicitor", "solicitor2"],
    groups: [{ mode: "or", filters: [
      { field: "solicitor", op: "eq", value: name }, { field: "solicitor2", op: "eq", value: name },
    ] }], sort: [{ field: "name", direction: "asc" }], offset: 0, limit: 25,
  } };
}

/** Called on EVERY current read, including signed Confirm without question
 * prose. Generic text equality folds case, native Portfolio membership does
 * not: refuse collisions rather than merging distinct exact saved labels. */
export function solicitorPlanProblem(plan: Plan, index: readonly PortfolioAskRow[]): string | null {
  if (plan.operation !== "query" && plan.operation !== "details" && plan.operation !== "periodGiving") return null;
  const names = plan.groups.flatMap(g => g.filters).filter(f => (f.field === "solicitor" || f.field === "solicitor2") && f.op === "eq");
  if (!names.length) return null;
  const saved = portfolioModel(index, portfolioAsk).solicitors;
  for (const f of names) {
    if (typeof f.value !== "string" || !saved.includes(f.value)) return exactEntryReason;
    if (saved.filter(name => same(name, String(f.value))).length !== 1)
      return "Distinct saved solicitor labels differ only by letter case. Please review the exact entries in Portfolio; CAT will not combine them into one portfolio.";
  }
  return null;
}

export function unknownSolicitorProblem(question: string, index: readonly PortfolioAskRow[]): string | null {
  // Use the SAME complete-input interpretation as initial dispatch. "A
  // portfolio" is collective, not a saved solicitor label. Extra qualifiers
  // do not match this compiler and still face the exact-name guard below.
  if (assignedProspectRequest(question)) return null;
  const named = namedAssignment(question);
  if (!named || /^(?:the |our )?(?:campaign committee|committee|solicitors?)$/i.test(named[1])) return null;
  return portfolioModel(index, portfolioAsk).solicitors.some(name => same(name, named[1])) ? null :
    exactEntryReason;
}

export function committeeIntentProblem(plan: Plan, latest: string): string | null {
  if (plan.operation === "clarify" || plan.operation === "unsupported") return null;
  const q = clean(latest);
  const roster = supportedRoster.some(r => r.test(q));
  if (plan.operation === "solicitors")
    return roster ? null : "The solicitor roster cannot preserve that selection or qualifier. Ask for the current campaign committee roster or state the exact prospect assignment question; roles, personal giving and zero-assignment membership are not established.";
  // Quoted text is not an entity request (literal notes checks remain at their owner).
  const metadata = withoutQuotes(q);
  const subject = /\b(?:committee|board|solicitors?)\b/i.test(metadata);
  const advice = /^(?:how (?:do|can|should|could|to|would)\b|where (?:do|can)|what (?:should|are (?:best|good))|help\b)/i.test(metadata);
  if (roster) return "That question asks for campaign committee solicitor entries, not prospect rows or campaign totals. A verified solicitor-roster operation is required.";
  const read = plan.operation === "query" || plan.operation === "details" || plan.operation === "periodGiving" ? plan : null;
  const collective = assignedProspectRequest(latest);
  if (collective) {
    const preserves = read?.operation === "query" && read.scope === "all" &&
      (read.output === collective.output || read.output === "both") && read.offset === 0 && read.limit === 25 &&
      read.fields.length === collective.fields.length && collective.fields.every(f => read.fields.includes(f)) &&
      read.groups.length === 1 && read.groups[0].mode === "and" && read.groups[0].filters.length === 1 &&
      read.groups[0].filters[0].field === "assigned" && read.groups[0].filters[0].op === "eq" && read.groups[0].filters[0].value === true &&
      read.sort.length === 1 && read.sort[0].field === "name" && read.sort[0].direction === "asc";
    return preserves ? null : "Assigned prospect questions require the complete assigned selection, names, and both primary and secondary solicitors. No selection or requested display will be omitted.";
  }
  const assignedCommittee = /\bprospects?\b.*\b(?:assigned to|in) (?:the |our |a |any )?(?:campaign committee|committee|solicitors?|portfolios?)$/i.test(q);
  if (assignedCommittee) {
    const preserves = read && read.scope === "all" && read.groups.some(g => g.mode === "and" && g.filters.some(f => f.field === "assigned" && f.op === "eq" && f.value === true));
    return preserves ? null : "Committee-assigned prospects require the effective assigned=true condition. No broader all-prospect query will run.";
  }
  // Exact named portfolio requests, including the existing plain solicitor phrasing.
  const named = namedAssignment(latest);
  if (named) {
    const name = named[1].trim();
    const preserves = read && read.scope === "all" && read.groups.some(g => g.mode === "or" && g.filters.length === 2 &&
      ["solicitor", "solicitor2"].every(field => g.filters.some(f => f.field === field && f.op === "eq" && typeof f.value === "string" && same(f.value, name))));
    return preserves ? null : "A named assignment request must retain the exact name in both primary-or-secondary solicitor predicates. Clarify an unknown or compound name; no broader portfolio will run.";
  }
  if (!subject || advice) return null;
  const connection = /\b(?:this|selected|open) (?:prospect|record)\b/i.test(metadata) && /\b(?:connection|assigned|solicitor)\b/i.test(metadata);
  if (connection)
    return read?.operation === "details" && read.scope === "selected" && read.fields.includes("solicitor") && read.fields.includes("solicitor2") ? null : "The selected prospect's committee connection requires selected details with both solicitor fields.";
  const namedConnection = /^(?:who is (?:the |our )?(?:solicitor|committee connection)|show (?:the )?(?:solicitors?|committee connection)) for (.+)$/i.exec(q);
  if (namedConnection) {
    const preserves = read?.operation === "details" && read.scope === "all" && read.fields.includes("solicitor") && read.fields.includes("solicitor2") &&
      read.groups.some(g => g.mode === "and" && g.filters.some(f => f.field === "name" && f.op === "eq" && typeof f.value === "string" && same(f.value, namedConnection[1])));
    return preserves ? null : "The named prospect connection requires its exact identity and both solicitor fields.";
  }
  // Ordinary prospect queries displaying assignment columns are not a roster.
  // Per-member workload questions are intentionally excluded from this exception.
  if (/\bprospects?\b/i.test(metadata) && !/\b(?:each|members?)\b/i.test(metadata)) return null;
  const rosterLike = /\b(?:who|how many|roster|members?|each|list|show|chair|emails?|phones?|gave|given|giving|donat\w*|zero|no assignments)\b/i.test(metadata);
  if (rosterLike) return "That committee request cannot be answered by substituting prospect rows, campaign totals or a different membership source. Clarify the roster or exact assignment question without dropping restrictions.";
  return null;
}

/** Uses the unchanged Portfolio owner, full effective paired index, no final AI. */
export function renderSolicitors(client: string, index: readonly PortfolioAskRow[]): string {
  const model = portfolioModel(index, portfolioAsk);
  const lines: string[] = [];
  let size = 0;
  for (const row of model.summary.slice(0, 25)) {
    const line = `- ${row.solicitor}: ${row.prospects} prospects · primary ${row.primary} · secondary ${row.secondary}`;
    if (size + line.length > 5000) break;
    lines.push(line); size += line.length + 1;
  }
  const total = model.solicitors.length;
  return `${client.toUpperCase()} · Campaign committee — dashboard solicitors\n\n${total} saved solicitor entries with current assignments; ${model.assigned.length} distinct assigned prospects.\n\n${lines.length < total ? `Showing ${lines.length} of ${total} entries. Open Portfolio → solicitor summary for the complete list.\n\n` : ""}${lines.join("\n")}\n\nThese are exact saved labels, which can combine names or roles; the entry count is not a confirmed headcount of individual committee members. People with no current assignments are not established by this view. A prospect can appear under both entries; per-entry counts are not additive.`;
}
