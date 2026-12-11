// Launch-only adapter: complete authorized saved tenant projection, never employee loaders.
import { namedPortfolioRequest, isSolicitorRosterRequest } from "@/lib/dashboard-cat/named-portfolio";
import { portfolioModel } from "@/lib/dashboard-cat/portfolio";
import { belongsToSolicitor } from "@/lib/dashboard-cat/assignment-members";
import { tenantToDonors } from "./adapter";
import type { TenantRecord } from "./tenant";

const oneLine = (s: string) => s.replace(/[\r\n\t]/g, " ");
const exactName = "Please use one exact saved solicitor name from your campaign’s Portfolio. I cannot confirm that entry or assume it has no assignments.";
const qualifier = "I can show the saved solicitor list or prospects assigned to one exact solicitor name. I cannot apply extra conditions to that answer yet. Please ask a complete question without those conditions, or use Portfolio to check them.";

/** Null means advice/another owner. No history or assistant prose selects a portfolio. */
export function portfolioAnswer(t: TenantRecord | null, question: string): string | null {
  const named = namedPortfolioRequest(question);
  const roster = isSolicitorRosterRequest(question);
  if (named.kind === "blocked") return qualifier;
  if (!roster && named.kind !== "supported") {
    // Fail closed on unsupported committee data questions; recruiting/assignment advice stays advice.
    const metadata = question.replace(/["“][^"”]*["”]|'[^']*'/g, "");
    const advice = /^(?:how (?:do|can|should|could|to|would)\b|where (?:do|can)|what (?:should|are (?:best|good))|help\b)/i.test(metadata.trim());
    if (!advice && /\b(?:committee|board|solicitors?|portfolios?)\b/i.test(metadata) &&
        /\b(?:who|what|which|how many|count|number|roster|members?|each|list|show|chair|emails?|phones?|gave|given|giving|donat\w*|zero|assigned|assignments)\b/i.test(metadata)) return qualifier;
    return null;
  }
  if (!t) return "Open a saved campaign first so I can check its current solicitor assignments.";
  const donors = tenantToDonors(t);
  const model = portfolioModel(donors, d => d.ask);
  const note = "These are saved solicitor labels, not a confirmed headcount of individual committee members. A label may combine names or roles. People with no current assignments are not established by this list. A prospect may appear under more than one solicitor; do not add their counts together.";
  const saved = "This uses the latest saved campaign, including primary and secondary assignments, regardless of stage. Unsaved changes are not included.";
  if (roster) {
    const lines: string[] = []; let size = 0;
    for (const row of model.summary.slice(0, 25)) {
      const line = `- ${oneLine(row.solicitor)}: ${row.prospects} prospects; primary ${row.primary}; secondary ${row.secondary}`;
      if (size + line.length > 5000) break;
      lines.push(line); size += line.length + 1;
    }
    return `${model.solicitors.length} saved solicitor entries have current assignments, covering ${model.assigned.length} distinct prospects.\n\n${lines.join("\n") || "No current solicitor assignments are saved."}${lines.length < model.solicitors.length ? `\n\nShowing ${lines.length} of ${model.solicitors.length} entries. Only the entries shown above are listed here. Review saved prospect assignments for the rest.` : ""}\n\n${note}\n\n${saved}`;
  }
  if (named.kind !== "supported") return null;
  const name = named.plan.groups[0].filters[0].value;
  if (!model.solicitors.includes(name)) return exactName;
  if (model.solicitors.filter(n => n.toLocaleLowerCase("en-US") === name.toLocaleLowerCase("en-US")).length !== 1)
    return "Two saved solicitor names differ only by letter case. Please review them in Portfolio; I will not combine those entries.";
  const rows = model.assigned.filter(d => belongsToSolicitor(d, name)).sort((a, b) => a.name.localeCompare(b.name) || a.cptid - b.cptid);
  const head = `${rows.length} prospect${rows.length === 1 ? " is" : "s are"} assigned to ${oneLine(name)} as primary or secondary solicitor. Each prospect is counted once.`;
  if (named.plan.output === "count") return `${head}\n\n${saved}`;
  const lines: string[] = []; let size = 0;
  for (const d of rows.slice(0, 25)) {
    const line = `- ${oneLine(d.name)} (ID ${d.cptid}); primary: ${oneLine(d.solicitor) || "Not assigned"}; secondary: ${oneLine(d.solicitor2 || "") || "Not assigned"}`;
    if (size + line.length > 5000) break;
    lines.push(line); size += line.length + 1;
  }
  return `${head}\n\nShowing ${lines.length} of ${rows.length} prospects:\n\n${lines.join("\n")}${lines.length < rows.length ? "\n\nOnly the prospects shown above are listed here. Review saved prospect assignments for the rest." : ""}\n\n${saved}`;
}
