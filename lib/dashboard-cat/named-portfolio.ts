// Pure grammar extracted from main35c8b lib/dashboard-cat/committee.ts.
// No planner, authentication, employee data, client enums or document dependencies.
export type NamedPortfolioPlan = {
  operation: "query"; scope: "all"; output: "count" | "rows";
  fields: string[]; groups: { mode: "or"; filters: { field: string; op: "eq"; value: string }[] }[];
  sort: { field: string; direction: "asc" }[]; offset: number; limit: number;
};
const committee = "(?:(?:our|the|my)\\s+)?(?:campaign\\s+committee(?:\\s+members?)?|committee\\s+members?|solicitors?)";
const supportedRoster = [
  `who (?:is|are) (?:on|in) ${committee}`,
  `who are ${committee}`,
  `(?:list|show|name)(?: me)? ${committee}(?: roster| names)?`,
  `(?:list|show)(?: me)? (?:the |our )?(?:campaign committee|solicitor) roster`,
  `how many ${committee}(?: (?:do we have|are there))?`,
  `how many prospects (?:does each|has each) (?:campaign committee member|committee member|solicitor) (?:have|been assigned)`,
  `(?:show|list)(?: me)? (?:the |our )?(?:campaign committee|committee member|solicitor) (?:workload|assignment summary)`,
].map(s => new RegExp(`^(?:please )?${s}$`, "i"));
const clean = (s: string) => s.trim().replace(/[?.!]+$/, "").replace(/\s+/g, " ");
export const isSolicitorRosterRequest = (question: string) => supportedRoster.some(r => r.test(clean(question)));
const withoutQuotes = (q: string) => q.replace(/["“][^"”]*["”]|'[^']*'/g, "");
type NamedPortfolioRequest = { kind: "supported"; plan: NamedPortfolioPlan } | { kind: "blocked"; reason: string } | { kind: "other" };
const exactEntryReason = "Please clarify the exact saved solicitor entry. That name does not match an entry with current assignments; this does not establish zero-assignment committee membership.";
/** Complete, intentionally small request grammar. Runs BEFORE planning, never
 * repairs a model candidate. Unconsumed assignment clauses fail closed. */
export function namedPortfolioRequest(question: string): NamedPortfolioRequest {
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
  if (/^(?:the |our )?(?:campaign committee|committee|solicitors?)$/i.test(name)) return { kind: "other" };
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
