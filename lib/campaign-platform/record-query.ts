// Deterministic complete-set reads. No provider, browser clock, or prompt context.
import type { TenantRecord } from "./tenant";
import { tenantToDonors } from "./adapter";
import { withIdentities } from "./identity";
import { STAGES } from "@/lib/demo-dashboard/data";

type Op = "gt" | "gte" | "lt" | "lte" | "eq";
type Filter = { field: "state" | "stage" | "solicitor" | "name" | "cptid" | "assigned" | "excluded"; value: string };
type Period = { basis: "fiscal"; year: number } | { basis: "calendar"; start: string; end: string };
export type RecordQueryPlan = {
  version: 1; mode: "count" | "list" | "total";
  metric: "records" | "capacity" | "ask" | "fiscalGiving" | "calendarCash";
  op: Op | null; threshold: number | null; period: Period | null; filters: Filter[];
};
export type RecordQueryResult = RecordQueryPlan | { clarification: string } | null;
const CLARIFY = { clarification: 'Please restate the complete record question with explicit filters. For example: “How many records in NV with capacity at least $100,000?” For annual giving, specify FY 2025 or calendar year 2025.' };
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const keys = (x: Record<string, unknown>, allowed: string[]) => Object.keys(x).length === allowed.length && allowed.every(k => Object.prototype.hasOwnProperty.call(x, k));
const clean = (x: unknown, max = 240): x is string => typeof x === "string" && x.length > 0 && x.length <= max && x === x.trim() && !/[\u0000-\u001f\u007f]/.test(x);
function validDay(x: unknown): x is string {
  if (typeof x !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return false;
  const n = Date.parse(`${x}T00:00:00Z`);
  return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === x;
}
/** Strict persisted-plan boundary, including scalar types and cross-field rules. */
export function validateRecordQueryPlan(raw: unknown): RecordQueryPlan | null {
  if (!record(raw) || !keys(raw, ["version", "mode", "metric", "op", "threshold", "period", "filters"]) || raw.version !== 1 ||
      !["count", "list", "total"].includes(String(raw.mode)) || typeof raw.mode !== "string" ||
      typeof raw.metric !== "string" || !["records", "capacity", "ask", "fiscalGiving", "calendarCash"].includes(raw.metric)) return null;
  if (raw.op !== null && (typeof raw.op !== "string" || !["gt", "gte", "lt", "lte", "eq"].includes(raw.op))) return null;
  if (raw.threshold !== null && (typeof raw.threshold !== "number" || !Number.isFinite(raw.threshold) || Math.abs(raw.threshold) > Number.MAX_SAFE_INTEGER)) return null;
  if ((raw.op === null) !== (raw.threshold === null)) return null;
  if (raw.metric === "records" && (raw.op !== null || raw.mode === "total")) return null;
  if (["capacity", "ask"].includes(raw.metric) && (raw.period !== null || raw.mode === "total" || raw.op === null || (raw.threshold as number) < 0)) return null;
  if (raw.metric === "records" && raw.period !== null) return null;
  if (raw.mode === "total" && raw.op !== null) return null;
  if (["fiscalGiving", "calendarCash"].includes(raw.metric)) {
    if (raw.mode !== "total" && raw.op === null) return null;
    const p = raw.period;
    if (!record(p)) return null;
    if (raw.metric === "fiscalGiving") {
      if (!keys(p, ["basis", "year"]) || p.basis !== "fiscal" || typeof p.year !== "number" || !Number.isInteger(p.year) || p.year < 1900 || p.year > 2199) return null;
    } else if (!keys(p, ["basis", "start", "end"]) || p.basis !== "calendar" || !validDay(p.start) || !validDay(p.end) || p.start >= p.end) return null;
  }
  if (!Array.isArray(raw.filters) || raw.filters.length > 7) return null;
  const seen = new Set<string>();
  for (const f of raw.filters) {
    if (!record(f) || !keys(f, ["field", "value"]) || typeof f.field !== "string" || !clean(f.value) ||
        !["state", "stage", "solicitor", "name", "cptid", "assigned", "excluded"].includes(f.field) || seen.has(f.field)) return null;
    seen.add(f.field);
    if (f.field === "state" && !/^[A-Z]{2}$/.test(f.value)) return null;
    if (f.field === "stage" && !STAGES.some(s => s === f.value)) return null;
    if (["assigned", "excluded"].includes(f.field) && !["true", "false"].includes(f.value)) return null;
    if (f.field === "cptid" && (!/^[1-9]\d{5,14}$/.test(f.value) || !Number.isSafeInteger(Number(f.value)))) return null;
  }
  // Copy, never retain a mutable token/provider object.
  return JSON.parse(JSON.stringify(raw)) as RecordQueryPlan;
}
const MONEY = String.raw`(-?\$?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?\s*(?:million|thousand|[km])?)`;
const COMPARATOR = String.raw`(at least|at most|more than|less than|greater than|over|above|under|below|exactly|>=|<=|>|<|=)`;
function comparison(text: string): { op: Op; threshold: number } | null {
  const m = text.match(new RegExp(`^${COMPARATOR}\\s*${MONEY}$`, "i"));
  if (!m) return null;
  const op: Op = /^(at least|>=)$/i.test(m[1]) ? "gte" : /^(at most|<=)$/i.test(m[1]) ? "lte" :
    /^(more than|greater than|over|above|>)$/i.test(m[1]) ? "gt" : /^(less than|under|below|<)$/i.test(m[1]) ? "lt" : "eq";
  const textAmount = m[2].replace(/[$,\s]/g, "").toLowerCase();
  const threshold = Number(textAmount.replace(/million|thousand|[km]$/, "")) * (/million|m$/.test(textAmount) ? 1e6 : /thousand|k$/.test(textAmount) ? 1e3 : 1);
  return Number.isFinite(threshold) && Math.abs(threshold) <= Number.MAX_SAFE_INTEGER ? { op, threshold } : null;
}
function filterClause(text: string): Filter | null {
  let m: RegExpMatchArray | null;
  if ((m = text.match(/^in ([a-z]{2})$/i))) return { field: "state", value: m[1].toUpperCase() };
  if ((m = text.match(/^stage (.+)$/i))) {
    const stage = STAGES.find(s => s.toLowerCase() === m![1].toLowerCase());
    return stage ? { field: "stage", value: stage } : null;
  }
  if ((m = text.match(/^(?:assigned to|named) "([^"]+)"$/i))) return { field: /^named/i.test(text) ? "name" : "solicitor", value: m[1] };
  if ((m = text.match(/^(?:id|cptid) ([1-9]\d{5,14})$/i))) return { field: "cptid", value: m[1] };
  if (/^(?:unassigned|assigned|excluded|not excluded)$/i.test(text)) return { field: /excluded/i.test(text) ? "excluded" : "assigned", value: /^(unassigned|not excluded)$/i.test(text) ? "false" : "true" };
  return null;
}
function period(text: string, now: Date): Period | null {
  let m: RegExpMatchArray | null;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  const day = `${part("year")}-${part("month")}-${part("day")}`, year = Number(part("year"));
  if ((m = text.match(/^(?:FY|fiscal year) (19\d{2}|20\d{2}|21\d{2})$/i))) return { basis: "fiscal", year: Number(m[1]) };
  if ((m = text.match(/^calendar year (19\d{2}|20\d{2}|21\d{2})$/i))) return { basis: "calendar", start: `${m[1]}-01-01`, end: `${Number(m[1]) + 1}-01-01` };
  if (/^last calendar year$/i.test(text)) return { basis: "calendar", start: `${year - 1}-01-01`, end: `${year}-01-01` };
  if (/^this calendar year$/i.test(text)) return { basis: "calendar", start: `${year}-01-01`, end: new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10) };
  if ((m = text.match(/^last ([1-9]\d{0,3}) days$/i))) return { basis: "calendar",
    start: new Date(Date.parse(day) - (Number(m[1]) - 1) * 86400000).toISOString().slice(0, 10),
    end: new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10) };
  // Explicit start boundary and end-year labeling are required, never inferred from UTC month.
  if ((m = text.match(/^last fiscal year with fiscal year starting (\d{2}-\d{2}) and labeled by ending year$/i))) {
    if (!validDay(`2001-${m[1]}`)) return null;
    const currentStart = `${year}-${m[1]}` <= day ? year : year - 1;
    return { basis: "fiscal", year: currentStart - (m[1] === "01-01" ? 1 : 0) };
  }
  return null;
}
function clauses(text: string): string[] {
  const result: string[] = [];
  let quoted = false, start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') quoted = !quoted;
    if (quoted || !/\s/.test(text[i])) continue;
    const separator = text.slice(i).match(/^\s+(?:and\s+(?!labeled by ending year$)|with\s+(?!fiscal year starting ))/i);
    if (!separator) continue;
    result.push(text.slice(start, i)); i += separator[0].length - 1; start = i + 1;
  }
  result.push(text.slice(start));
  return result.filter(Boolean);
}
/** Whole-question grammar. Unsupported factual questions must not fall through to AI. */
export function parseRecordQuery(question: string, now: Date): RecordQueryResult {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) return { clarification: "I need the server's current date before checking a giving period." };
  let q = question.trim().replace(/[?!.]$/, "").replace(/^please /i, "");
  if (/^(how (?:can|should)|how do (?:we|I|you) (?:show|thank|write|save|use|prepare|plan|approach|explain)|how about (?:writing|drafting|preparing)|what should|why|explain|help me|recommend|draft|write)\b/i.test(q)) return null;
  // These syntactic conveniences still consume the entire question below.
  q = q.replace(/^who (gave .+)$/i, "list donors $1")
    .replace(/\b(donors|records|prospects|people) (?:have|having) capacity\b/i, "$1 with capacity")
    .replace(/\b(donors|records|prospects|people) are in ([a-z]{2})\b/i, "$1 in $2");
  const header = q.match(/^(how many|count|list|show|who are|what is the total)\s+(?:(?:of )?(?:our|the|saved|all) )?(records|prospects|donors|people|giving|cash)(?:\s+(.*))?$/i);
  // Advice stays on the advice path, including advice mentioning donors/capacity.
  if (!header) {
    if (/^(how (?:can|should|do|does)|what (?:is|are) (?:a |an |the best)|why|explain|help me|recommend|draft|write)\b/i.test(q) &&
        !/\b(our|saved|my|this campaign)\b/i.test(q)) return null;
    return /^(only|instead|what about)\b/i.test(q) || /\b(how many|count|list|show|who|which|total|gave|given|giving|capacity|records?|donors?|prospects?|cash|fiscal|FY)\b/i.test(q) ? CLARIFY : null;
  }
  const plan: RecordQueryPlan = { version: 1, mode: /^what/i.test(header[1]) ? "total" : /^(how many|count)$/i.test(header[1]) ? "count" : "list",
    metric: "records", op: null, threshold: null, period: null, filters: [] };
  const parts = clauses(header[3] ?? "");
  for (let part of parts.filter(Boolean)) {
    part = part.replace(/^(?:with|whose|who have|who)\s+/i, "");
    const filter = filterClause(part);
    if (filter) { plan.filters.push(filter); continue; }
    let m = part.match(/^(capacity|ask)\s+(.+)$/i);
    if (m && plan.metric === "records") {
      const c = comparison(m[2]); if (!c) return CLARIFY;
      plan.metric = m[1].toLowerCase() as "capacity" | "ask"; Object.assign(plan, c); continue;
    }
    m = part.match(/^(?:gave|giving|cash received)(?:\s+(.+?))?\s+in\s+(.+)$/i);
    // Total giving/cash header consumes "in PERIOD" rather than a duplicate noun.
    if (!m && /^(giving|cash)$/i.test(header[2])) {
      const p = part.match(/^in (.+)$/i);
      if (p) m = [part, "", p[1]] as RegExpMatchArray;
    }
    if (m && plan.metric === "records") {
      const p = period(m[2], now); if (!p) return { clarification: "Please specify an explicit FY year or calendar year. For last fiscal year, also supply the fiscal-year start (MM-DD) and whether the year label is its ending year." };
      if (p.basis === "fiscal" && /^cash received/i.test(part)) return { clarification: "Imported fiscal annual totals are not dated cash receipts. Please specify a calendar cash period." };
      const c = m[1] ? comparison(m[1]) : null;
      if (m[1] && !c) return CLARIFY;
      plan.metric = p.basis === "fiscal" ? "fiscalGiving" : "calendarCash"; plan.period = p;
      if (c) Object.assign(plan, c);
      continue;
    }
    return CLARIFY;
  }
  if (/^(giving|cash)$/i.test(header[2]) && !["calendarCash", "fiscalGiving"].includes(plan.metric)) return CLARIFY;
  if (/^cash$/i.test(header[2]) && plan.metric === "fiscalGiving") return { clarification: "Imported FY totals are fiscal annual giving, not dated cash receipts. Please specify a calendar cash period instead." };
  return validateRecordQueryPlan(plan) ?? CLARIFY;
}

/** Amend only a complete short form. Unknown amendments clear carry at the caller. */
export function amendRecordQuery(plan: RecordQueryPlan, question: string): RecordQueryPlan | null {
  const p = validateRecordQueryPlan(plan); if (!p) return null;
  const q = question.trim().replace(/[?!.]$/, "");
  if (/^(list|show)(?: (?:them|those|the records|the names))?$/i.test(q)) p.mode = "list";
  else if (/^(how many|count)(?: (?:them|those))?$/i.test(q)) p.mode = "count";
  else {
    const f = filterClause(q.replace(/^only /i, ""));
    if (f) p.filters = [...p.filters.filter(x => x.field !== f.field), f];
    else {
      const c = comparison(q.replace(/^(?:only )?(?:capacity|ask|giving) /i, ""));
      if (!c || p.metric === "records" || p.mode === "total" || /^(?:only )?(?:capacity|ask|giving) /i.test(q) &&
          !q.toLowerCase().includes(p.metric === "fiscalGiving" || p.metric === "calendarCash" ? "giving" : p.metric)) return null;
      Object.assign(p, c);
    }
  }
  return validateRecordQueryPlan(p);
}

/** Plain-language preview of the exact signed read, never a query-language dump. */
export function describeRecordQuery(input: RecordQueryPlan): string {
  const p = validateRecordQueryPlan(input);
  if (!p) return CLARIFY.clarification;
  const filters = p.filters.map(f => {
    if (f.field === "state") return `state is ${f.value}`;
    if (f.field === "stage") return `stage is ${f.value}`;
    if (f.field === "solicitor") return `primary or secondary solicitor is exactly ${JSON.stringify(f.value)}`;
    if (f.field === "name") return `full name is exactly ${JSON.stringify(f.value)}`;
    if (f.field === "cptid") return `record ID is ${f.value}`;
    if (f.field === "excluded") return f.value === "true" ? "excluded records only" : "non-excluded records only";
    return f.value === "true" ? "has a primary or secondary solicitor" : "has no primary or secondary solicitor";
  });
  let metric = p.metric === "capacity" ? "reviewed non-sample capacity" : p.metric === "ask" ? "current proposed ask" :
    p.period?.basis === "fiscal" ? `imported fiscal annual giving for FY ${p.period.year}` :
    p.period?.basis === "calendar" ? `dated campaign cash from ${p.period.start} up to but not including ${p.period.end}, using Pacific calendar dates` : "";
  if (p.op) metric += ` ${{gt:"more than",gte:"at least",lt:"less than",lte:"at most",eq:"exactly"}[p.op]} ${money(p.threshold!)}`;
  if (metric) filters.push(metric);
  return `${p.mode === "count" ? "Count" : p.mode === "list" ? "List" : "Total giving for"} saved records${filters.length ? ` where ${filters.join("; ")}` : ""}. Excluded and declined records remain included unless explicitly filtered out.`;
}

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
function amountCents(n: number): number | null {
  const cents = Math.round(n * 100);
  return Number.isFinite(n) && Number.isSafeInteger(cents) && Math.abs(n * 100 - cents) <= 0.00001 ? cents : null;
}
const compare = (n: number, op: Op | null, v: number | null) => op === null || (op === "gt" ? n > v! : op === "gte" ? n >= v! : op === "lt" ? n < v! : op === "lte" ? n <= v! : n === v);
const oneLine = (s: string) => s.replace(/[\r\n\u0000-\u001f\u007f]/g, " ").slice(0, 240);
/** Fresh authorized tenant only. Always filters/counts the full effective set before rendering. */
export function executeRecordQuery(tenant: TenantRecord | null, input: RecordQueryPlan): string {
  const p = validateRecordQueryPlan(input);
  if (!p) return CLARIFY.clarification;
  if (!tenant) return "Open a saved campaign first so I can check its records.";
  try {
    const t = withIdentities(tenant), people = t.constituents ?? [], donors = tenantToDonors(t);
    if (new Set(people.map(c => c.recordKey)).size !== people.length) return "Some saved records share an edit identity. Please repair those identities before checking the records.";
    const ids = new Map(people.map(c => [c.cptid!, c]));
    let rows = donors.filter(d => {
      const c = ids.get(d.cptid)!;
      return p.filters.every(f => {
        const v = f.value.toLowerCase();
        if (f.field === "state") return (c.identityOverrides?.state ?? c.state).toLowerCase() === v;
        if (f.field === "stage") return d.stage.toLowerCase() === v;
        if (f.field === "name") return d.name.toLowerCase() === v;
        if (f.field === "cptid") return String(d.cptid) === f.value;
        if (f.field === "assigned") return (!!(d.solicitor.trim() || d.solicitor2?.trim())) === (v === "true");
        if (f.field === "excluded") return !!c.excluded === (v === "true");
        return [d.solicitor, d.solicitor2 ?? ""].some(x => x.toLowerCase() === v);
      });
    });
    const scopeCount = rows.length;
    let unknown = 0, badDates = 0;
    const values = new Map<number, number>();
    // Campaign ledgers are name-linked. Refuse ambiguous identity joins, never duplicate cash.
    if (p.metric === "calendarCash") {
      const names = new Set<string>();
      for (const c of people) { if (names.has(c.name)) return "Some campaign gifts cannot be linked to one unique record. Please resolve duplicate donor names before asking for period cash."; names.add(c.name); }
      if (t.gifts.some(g => g.kind === "gift" && !names.has(g.donor))) return "Some campaign cash is not linked to a saved record. Please reconcile those gifts before checking period cash.";
    }
    rows = rows.filter(d => {
      const c = ids.get(d.cptid)!;
      let value: number | null = 0;
      if (p.metric === "capacity") {
        value = c.ds?.source === "donorsearch" && c.ds.confidence === "high" && Number.isFinite(c.ds.capacity) && c.ds.capacity > 0 ? c.ds.capacity : null;
      } else if (p.metric === "ask") value = d.ask;
      else if (p.metric === "fiscalGiving" && p.period?.basis === "fiscal") {
        const year = String(p.period.year), history = c.annualGiving?.filter(a => a.fiscalYear === year) ?? [];
        const cents = history.length === 1 ? amountCents(history[0].amount) : null;
        value = cents === null ? null : cents / 100;
      } else if (p.metric === "calendarCash" && p.period?.basis === "calendar") {
        const period = p.period;
        const gifts = t.gifts.filter(g => g.kind === "gift" && g.donor === c.name);
        let cents = 0;
        for (const g of gifts) {
          if (!validDay(g.date)) { badDates++; continue; }
          if (g.date >= period.start && g.date < period.end) {
            const amount = amountCents(g.amount);
            if (amount === null || !Number.isSafeInteger(cents + amount)) { value = null; break; }
            cents += amount; // Signed corrections remain signed, summed as cents.
          }
        }
        if (value !== null) value = cents / 100;
      }
      if (value === null || !Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) { unknown++; return false; }
      values.set(d.cptid, value);
      return compare(value, p.op, p.threshold);
    }).sort((a, b) => a.cptid - b.cptid);
    const label = p.metric === "fiscalGiving" && p.period?.basis === "fiscal" ? `FY ${p.period.year} imported fiscal annual giving` :
      p.metric === "calendarCash" && p.period?.basis === "calendar" ? `dated campaign cash received from ${p.period.start} through ${new Date(Date.parse(p.period.end) - 86400000).toISOString().slice(0, 10)} (Pacific calendar dates)` :
      p.metric === "capacity" ? "reviewed non-sample capacity" : p.metric === "ask" ? "current proposed ask" : "records";
    const qualification = unknown ? ` ${unknown} of ${scopeCount} selected records have missing or unusable ${p.metric === "fiscalGiving" ? "annual history for that FY" : p.metric === "capacity" ? "reviewed non-sample capacity" : "amounts"} and are not treated as zero.` : "";
    const caution = badDates ? ` ${badDates} cash row${badDates === 1 ? " has" : "s have"} missing or invalid dates and cannot be assigned to a period; totals and threshold matches may be incomplete.` : "";
    const basis = p.metric === "fiscalGiving" ? " These are imported fiscal totals, not calendar cash or lifetime giving." : "";
    const totalCents = rows.reduce((n, d) => n + Math.round(values.get(d.cptid)! * 100), 0);
    if (p.mode === "total" && !Number.isSafeInteger(totalCents)) return "The saved amounts exceed the range I can safely total. Please reconcile those amounts before checking giving.";
    const summary = p.mode === "total" ? `${label}: ${money(totalCents / 100)}.` :
      `${rows.length} ${unknown || badDates ? "known " : ""}record${rows.length === 1 ? "" : "s"} match${rows.length === 1 ? "es" : ""}${p.metric === "records" ? "" : ` for ${label}`}.`;
    if (p.mode !== "list") return summary + qualification + caution + basis;
    let length = 0;
    const shown: string[] = [];
    for (const d of rows) {
      const row = `- ${oneLine(d.name)} (ID ${d.cptid})${p.metric === "records" ? "" : `: ${money(values.get(d.cptid)!)}`}`;
      if (shown.length >= 50 || length + row.length > 10000) break;
      shown.push(row); length += row.length;
    }
    return summary + qualification + caution + basis + (shown.length < rows.length ? ` Showing ${shown.length} of ${rows.length}.` : "") + (shown.length ? `\n\n${shown.join("\n")}` : "");
  } catch {
    return "I could not safely read the saved campaign's complete records. Please check its record identities and try again.";
  }
}
