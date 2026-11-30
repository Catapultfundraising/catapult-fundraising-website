import { portfolioModel, portfolioAsk, type PortfolioAskRow } from "@/lib/portal-v2/portfolio";
import { assignmentText } from "@/lib/portal-v2/effective-assignment";
import type { ChatMessage } from "./protocol";

type Intent = "all" | "clarify" | null;
const followUp = (s: string) => /^(?:and\s+)?(?:who are (?:they|the prospects|those prospects)|which prospects(?: are (?:they|those))?|(?:list|show|name) (?:them|the prospects|their names))[?!.\s]*$/i.test(s.trim());
function directIntent(q: string): Intent {
  if (/\b(?:capacity|ask|gifts?|giving|pledge|lifetime|notes?|cptid)\b|\b(?:this|that|selected)\s+(?:prospect|record|donor)\b/i.test(q)) return null;
  const assignment = /\b(?:assigned|assignments?|solicitors?)\b/i.test(q) || /\bcampaign\s+prospects?\b/i.test(q);
  const request = /\b(?:how many|who|which|list|show|count|name|number of)\b/i.test(q);
  if (!assignment || !request) return null;
  // Only the full-assigned selection is interpreted here. Never invent arbitrary
  // filters, selected-record context or a solicitor name from free text.
  const words = q.toLowerCase().replace(/[^a-z\s]/g," ").split(/\s+/).filter(Boolean);
  const allowed = new Set("how many who which list show count name names number of prospects prospect donors donor campaign have has with assigned assignments assignment solicitors solicitor primary secondary either both all current full file are is they them their the and to do we our can you please tell me what everyone each in a an".split(" "));
  return words.every(w => allowed.has(w)) ? "all" : "clarify";
}
/** History carries only a narrow selection intent, never saved facts or IDs.
 * Only user turns count; a different intervening user question breaks the chain.
 */
export function assignmentListIntent(messages: readonly ChatMessage[]): Intent {
  const users = messages.filter(m => m.role === "user");
  const last = users[users.length - 1]?.content ?? "";
  if (!followUp(last)) return directIntent(last);
  for (let i=users.length-2;i>=0;i--) {
    if (followUp(users[i].content)) continue;
    return directIntent(users[i].content) === "all" ? "all" : null;
  }
  return null;
}
const short = (value: unknown, max: number) => {
  const s = String(value ?? "").replace(/\s+/g," ").trim();
  return s.length > max ? `${s.slice(0,max-1)}…` : s;
};
export const ASSIGNMENT_LIST_LIMIT = 50;
/** The same full paired index and model as Portfolio / Campaign Prospects. */
export function assignedProspectAnswer(client: string, index: readonly (PortfolioAskRow & {name?:string})[]): string {
  if (new Set(index.map(r=>r.cptid)).size !== index.length) throw new Error("Ambiguous current assignment index");
  const rows = portfolioModel([...index], portfolioAsk).assigned;
  const lines: string[]=[];
  let chars=0;
  for (const r of rows) {
    if (lines.length >= ASSIGNMENT_LIST_LIMIT) break;
    const line = `- ${short(r.name,140) || `Name not recorded (CPTID ${r.cptid})`} — Primary: ${short(assignmentText(r.solicitor),100) || "Unassigned"}; Secondary: ${short(assignmentText(r.solicitor2),100) || "Unassigned"}${r.assignmentConflict ? "; merged assignment needs review" : ""}`;
    if (chars+line.length>6000) break;
    lines.push(line); chars+=line.length+1;
  }
  return `${client.toUpperCase()}: ${rows.length.toLocaleString("en-US")} unique prospects have an assigned primary or secondary solicitor. Both columns count the prospect only once; all statuses are included.\n\nShowing ${lines.length.toLocaleString("en-US")} of ${rows.length.toLocaleString("en-US")} current assigned prospects${lines.length<rows.length ? " (bounded list, not the full selection)" : ""}:\n\n${lines.join("\n") || "No current assigned prospects."}\n\nOpen Campaign Prospects → All solicitors, or Portfolio → All assigned prospects, for the full current selection and download controls. Long fields may be shortened here. This list was re-read from this dashboard’s current effective assignments; merged/deleted records are excluded.`;
}
