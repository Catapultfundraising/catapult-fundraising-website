import { selectionWords } from "./presentation";
/** Historical recorded-giving aggregation only. No cash inference or write capability. */
import type { PeriodGivingPlan, ReadPlan } from "./semantic";
import { executePlan } from "./semantic";
import { buildOverlay, mergedSources, type UpdateRow } from "@/lib/portal-v2/record-overlay";
import type { ReportRow } from "@/lib/portal-v2/report-fields";
import type { PortalClient } from "@/lib/portal-v2/clients";

type SourceRecord = { gifts?: { date?: string; amount: number }[]; years?: { year: number; amount: number }[]; summary?: { gifts?: number; lifetime?: number }; [key: string]: unknown };
export type PeriodView = {
    data: { asOf?: string; records: Record<string, unknown> };
    state: { updates: unknown[] };
    projection: { index: { cptid: number }[]; record(id: number): unknown };
};
export function trustedPeriodClock(now: Date) {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now);
    const get = (key: string) => Number(parts.find(p => p.type === key)?.value);
    const year = get("year"), month = get("month"), day = get("day");
    if (!Number.isInteger(year) || year < 1901 || year > 9998) throw Error("Current period clock unavailable");
    return { year, month, day, context: `Trusted current Pacific date: ${year}-${String(month).padStart(2,"0")}-${String(day).padStart(2,"0")}. Previous completed calendar year: ${year-1}. JAG/CSNF previous completed July-start fiscal ending year: ${month >= 7 ? year : year-1}. For last year/last calendar year use calendar year:null; for last fiscal year use fiscal year:null. The server resolves these from this date, NEVER source asOf or newest gift.` };
}
type Clock = ReturnType<typeof trustedPeriodClock>;
export function resolveGivingPeriod(client: PortalClient, plan: PeriodGivingPlan, clock: Clock) {
    if (plan.period.basis === "fiscal" && !["jag", "csnf"].includes(client))
        return { unavailable: "This dashboard has no supported July-start fiscal historical-giving owner. Please ask for a calendar year; I cannot split calendar-year aggregates into an assumed fiscal year." };
    const fiscal = plan.period.basis === "fiscal";
    const year = plan.period.year ?? (fiscal ? (clock.month >= 7 ? clock.year : clock.year - 1) : clock.year - 1);
    const start = `${fiscal ? year - 1 : year}-${fiscal ? "07" : "01"}-01`;
    const end = `${fiscal ? year : year + 1}-${fiscal ? "07" : "01"}-01`;
    return { year, start, end, label: fiscal ? `FY${year} (July 1, ${year-1}–June 30, ${year})` : `calendar ${year} (January 1–December 31, ${year})` };
}
const dayKey = (raw: unknown): string | null => {
    if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    const t = Date.parse(raw);
    return Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === raw ? raw : null;
};
/** Existing legacy owners already rounded each row. Validate that boundary,
 * then aggregate integer cents. Never silently coerce missing/unsafe values to0. */
export function recordedCents(value: unknown): bigint | null {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    const cents = Math.round(value * 100);
    if (!Number.isSafeInteger(cents) || Math.abs(value - cents / 100) > 0.0000001) return null;
    return BigInt(cents);
}
function thresholdCents(value: string) { return BigInt(value.replace(".", "")); }
const compare = (a: bigint, op: string, b: bigint) => op === "gt" ? a > b : op === "gte" ? a >= b : op === "lt" ? a < b : op === "lte" ? a <= b : a === b;
const usd = (cents: bigint) => {
    const raw = (cents < BigInt(0) ? -cents : cents).toString().padStart(3,"0");
    return `${cents < BigInt(0) ? "-" : ""}$${raw.slice(0,-2).replace(/\B(?=(\d{3})+(?!\d))/g,",")}.${raw.slice(-2)}`;
};
export function executePeriodGiving(client: PortalClient, plan: PeriodGivingPlan, view: PeriodView, reportRows: readonly ReportRow[], clock: Clock, selectedId?: number, canonicalPvas = true) {
    const period = resolveGivingPeriod(client, plan, clock);
    if ("unavailable" in period) return { unavailable: period.unavailable };
    if (client === "baq" || client === "imas") return { unavailable: `${client.toUpperCase()} has ${client === "imas" ? "lifetime-only giving summaries, not a dated historical gift feed" : "no loaded historical gift feed"}. I cannot establish donors' giving in ${period.label}. Unavailable history is not zero donors.` };
    if (client === "pvas" && !canonicalPvas) return { unavailable: "PVAS legacy-mode calendar history has not been validated for this operation. I cannot safely calculate a period donor count from that representation." };
    const selection: ReadPlan = { operation: "query", scope: plan.scope, output: "rows", fields: ["name"], groups: plan.groups, sort: [], offset: 0, limit: 25 };
    // Reuse exact filter/null/assignment/capacity/solicitor rules on the full projection.
    // Internal unpaged selection; never one network request per record.
    const validation = executePlan(selection, reportRows, selectedId, true);
    if ("clarify" in validation) return { clarify: validation.clarify };
    const indexIds = new Set(view.projection.index.map(r => r.cptid));
    if (new Set(reportRows.map(r => r.cptid)).size !== indexIds.size || reportRows.some(r => typeof r.cptid !== "number" || !indexIds.has(r.cptid))) throw Error("Current period identity projection mismatch");
    const overlay = buildOverlay(view.state.updates as UpdateRow[]);
    let noHistory = 0, uncertain = 0, withHistory = 0;
    const matches: { cptid: number; name: string; cents: bigint }[] = [];
    for (const row of validation.rows) {
        const id = Number(row.cptid);
        const record = view.projection.record(id) as SourceRecord | null;
        if (!record) throw Error("Current historical record unavailable");
        let total = BigInt(0), history = false, unknown = false;
        if (client === "pvas") {
            // Generic record overlays do not fold years. Read originals once per
            // exact merged identity inside this SAME paired view; no raw native sum.
            for (const id of [Number(row.cptid), ...mergedSources(overlay, Number(row.cptid))]) {
                const original = view.data.records[String(id)] as SourceRecord | undefined;
                if (!original) continue; // dashboard/campaign-only identity has no history
                if (original.years !== undefined && !Array.isArray(original.years)) throw Error("Invalid current calendar-year history");
                const seen = new Set<number>();
                for (const y of original.years ?? []) {
                    if (!Number.isInteger(y.year) || y.year < 1900 || y.year > 9998 || seen.has(y.year)) { unknown = true; continue; }
                    seen.add(y.year); history = true;
                    const cents = recordedCents(y.amount);
                    if (cents === null) { if (y.year === period.year) unknown = true; continue; }
                    if (y.year === period.year) total += cents;
                }
            }
        } else {
            if (record.gifts !== undefined && !Array.isArray(record.gifts)) throw Error("Invalid current gift history");
            for (const g of record.gifts ?? []) {
                history = true;
                const cents = recordedCents(g.amount);
                if (cents === null) { unknown = true; continue; }
                if (cents === BigInt(0)) continue;
                const date = dayKey(g.date);
                if (!date) { unknown = true; continue; }
                if (date >= period.start && date < period.end) total += cents;
            }
        }
        if (!history) { noHistory++; continue; }
        withHistory++;
        if (unknown) { uncertain++; continue; }
        // "Donors gave" always means net-positive first, even for lt/lte/eq0.
        if (total <= BigInt(0)) continue;
        if (plan.threshold && !compare(total, plan.threshold.op, thresholdCents(plan.threshold.amount))) continue;
        matches.push({ cptid: id, name: String(row.name ?? ""), cents: total });
    }
    if (withHistory === 0 && noHistory > 0)
        return { unavailable: `No annual historical giving is recorded for the selected ${noHistory === 1 ? "identity" : "identities"}. I cannot establish donors' giving in ${period.label}; unavailable history is not zero giving.` };
    if (withHistory > 0 && uncertain === withHistory)
        return { unavailable: `All selected recorded histories have undated/invalid values that could change their totals in ${period.label}. I cannot establish the period donor count; unknown history is not zero giving.` };
    const sorts = plan.sort.length ? plan.sort : [{ field: "name" as const, direction: "asc" as const }];
    matches.sort((a,b) => { for (const s of sorts) {
        const c = s.field === "periodTotal" ? (a.cents > b.cents ? 1 : a.cents < b.cents ? -1 : 0) : s.field === "cptid" ? a.cptid-b.cptid : a.name.localeCompare(b.name,"en-US",{sensitivity:"base"});
        if(c) return s.direction === "desc" ? -c : c;
    } return a.cptid-b.cptid; });
    return { period, total: matches.length, rows: matches.slice(plan.offset,plan.offset+plan.limit), noHistory, uncertain, withHistory, source: client === "pvas" ? "calendar-year giving (CYG)" : "historical gift rows", asOf: view.data.asOf };
}
export function renderPeriodGiving(client: string, plan: PeriodGivingPlan, result: ReturnType<typeof executePeriodGiving>) {
    if ("unavailable" in result) return result.unavailable!;
    if ("clarify" in result) return result.clarify!;
    const threshold = plan.threshold ? `${({"eq":"exactly","gt":"more than","gte":"at least","lt":"less than","lte":"at most"} as const)[plan.threshold.op]} ${usd(thresholdCents(plan.threshold.amount))}` : "a positive amount";
    const criteria=selectionWords(plan.groups);
    const prefix = `${result.total} donors gave ${threshold} in ${result.period.label}, based on cumulative recorded giving per donor.${criteria ? `\nThey also have ${criteria}.` : ""}`;
    const suffix = `\n\n${result.uncertain ? `${result.uncertain} donors have incomplete or invalid dates or amounts and are excluded; this is not a complete donor count. ` : ""}${result.noHistory ? `${result.noHistory} prospects have no recorded annual giving history and are excluded, not counted as giving zero. ` : ""}Amounts include recorded adjustments and refunds; only donors with a positive net total are counted. These historical amounts are not a confirmation of cash received.\n\n${plan.scope === "selected" ? "Checked only the prospect you have open" : "Checked all prospects, regardless of status, except where your conditions say otherwise"}.${result.asOf ? ` Source dated ${result.asOf.slice(0,80)}.` : ""} The file may not include every gift from this period.`;
    if (plan.output === "count") return prefix + suffix;
    const lines: string[] = [];
    const render = () => `${prefix}\n\nShowing ${lines.length} of ${result.total}${plan.offset ? ` at offset ${plan.offset}` : ""}:\n${lines.join("\n") || "No recorded matches at this offset."}${plan.offset+lines.length<result.total ? `\nTo see more, ask for offset ${plan.offset+lines.length} explicitly.` : ""}${suffix}`;
    for (const r of result.rows) {
        lines.push(`- CPTID ${r.cptid} · ${r.name.replace(/[\r\n]/g," ").slice(0,240)} · Recorded giving in this period: ${usd(r.cents)}`);
        if (render().length > 7800) { lines.pop(); break; }
    }
    return render();
}
