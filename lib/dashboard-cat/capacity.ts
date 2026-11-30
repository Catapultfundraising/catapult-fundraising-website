import { parseCapacity, type ReportRow } from "@/lib/portal-v2/report-fields";
import { isCampaignProspect } from "@/lib/portal-v2/effective-assignment";

export type CapacityCountIntent = { threshold: number; assigned: boolean } | { clarify: true };
/** Small explicit aggregate grammar, not an AI-derived filter or an amount guess. */
export function capacityCountIntent(question: string): CapacityCountIntent | null {
  const q = question.toLowerCase().replace(/[≥]/g, ">=");
  if (!/\b(?:how many|count|number of)\b/.test(q) || !/\b(?:giving\s+|wealth[- ]based\s+)?capacit(?:y|ies)\b/.test(q)) return null;
  // Do not silently apply capacity arithmetic to asks, gifts, a person or chart seats.
  const amounts = [...q.matchAll(/\$?\s*\d[\d,]*(?:\.\d+)?\s*(?:[kmb]\b)?/g)];
  if (amounts.length !== 1 || /-\s*\$?\s*\d/.test(q)) return { clarify: true };
  const rest = q.replace(amounts[0][0], " ").replace(/[?!.,+]/g, " ").replace(/>=/g, " ").trim();
  const allowed = new Set("can could you please tell me how many count number of our all current available full file prospects prospect donors donor records record with have has a an the giving wealth based capacity capacities at least and up plus or more than equal to assigned campaign are there do we in dashboard whose is".split(" "));
  if (rest.split(/[\s-]+/).some(w => w && !allowed.has(w)) || /\b(?:over|above|under|below|less|more than|greater than|not|unassigned)\b|[<>]/.test(q.replace(/>=/g,""))) return { clarify: true };
  // Require an inclusive threshold operator; a bare amount could mean an exact band.
  if (!/(?:\+|>=)|\b(?:plus|at least|or more|and up|equal to)\b/.test(q)) return { clarify: true };
  const raw = amounts[0][0].trim();
  const threshold = parseCapacity(raw.startsWith("$") ? raw : `$${raw}`).min;
  if (threshold === null || !Number.isFinite(threshold) || threshold < 0 || threshold > Number.MAX_SAFE_INTEGER) return { clarify: true };
  return { threshold, assigned: /\bassigned\b|\bcampaign\s+prospects?\b/.test(q) };
}

/** The dashboard's actual screening strings include a DonorSearch band code,
 * e.g. F $500,000-$999,999. The source capmin owner extracts the first dollar
 * amount, while Report Builder's anchored parser cannot read the leading code.
 * Strip ONLY that explicit one-letter code, then reuse the conservative range
 * parser. Never parse arbitrary prose, numeric capMin, asks or giving history.
 */
export function dashboardCapacityMinimum(raw: string): number | null {
  return parseCapacity(raw.trim().replace(/^[A-Z]\s*(?:[-–—]\s*)?(?=\$)/, "")).min;
}

/** Complete effective rows only: never bounded prompt/export/sample rows. */
export function capacityCount(rows: readonly ReportRow[], intent: { threshold: number; assigned: boolean }) {
  const selected = intent.assigned ? rows.filter(r => isCampaignProspect({ solicitor: String(r.solicitor ?? ""), solicitor2: String(r.solicitor2 ?? "") })) : rows;
  const minimums = selected.map(r => dashboardCapacityMinimum(String(r.capacity ?? "")));
  return { total: selected.length,
    count: minimums.filter(n => n !== null && n >= intent.threshold).length,
    unknown: minimums.filter(n => n === null).length };
}
