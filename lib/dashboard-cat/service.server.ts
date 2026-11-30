import "server-only";
import { dashboardCoverage } from "./chart";
import { assignmentListIntent, assignedProspectAnswer } from "./assignments";
import { capacityCountIntent, capacityCount } from "./capacity";
import { buildReportRows } from "@/lib/portal-v2/report-route";
import { PORTAL_V2, campaignByLevel, type PortalClient } from "@/lib/portal-v2/clients";
import { reconstructDashboardExport, readCurrentDashboardExportView } from "@/lib/portal-v2/dashboard-export.server";
import { buildDashboardExportModel, tableExportPayload, type CurrentExportPayload } from "@/lib/portal-v2/dashboard-export-types";
import { topicsFor } from "@/lib/dashboard-help";
import { buildAssistantPrompt, retrieve, fallbackAnswer } from "./knowledge.server";
import { retrieveWebsite } from "./website-knowledge.server";
import type { AssistantRequest, ChatMessage } from "./protocol";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
/** A bounded text view. Totals are never inferred from these partial rows. */
export function payloadText(p: CurrentExportPayload, limit = 20, chars = 7000): string {
  const rows = p.sections.flatMap(s => s.rows), head = `${p.title}\n${p.subtitle ?? ""}\n`;
  const lines = rows.slice(0, limit).map(r => p.cols.map((c, i) => `${c.label}: ${r[i] === null || r[i] === "" ? "Not recorded" : c.kind === "usd" && typeof r[i] === "number" ? usd(r[i] as number) : String(r[i] ?? "Not recorded")}`).join(" · "));
  const raw = head + lines.join("\n\n");
  return `${raw.slice(0, chars)}\n${rows.length > limit || raw.length > chars ? "PARTIAL: rows or text omitted. Do not infer complete counts, totals or missing facts." : "End of this saved selection."}`;
}

async function complete(client: PortalClient, system: string, messages: ChatMessage[]): Promise<string | null> {
  // No direct OpenAI call, keys, new providers or Launch account impersonation.
  // The review proxy URL is an explicit existing-environment prerequisite.
  const url = process.env.ENGAGE_EMPLOYEE_ASSIST_URL, secret = process.env.PORTAL_WRITE_SECRET;
  if (!url || !secret) return null;
  const target = new URL(url);
  if (target.protocol !== "https:" || target.username || target.password ||
    !(target.hostname === "engage.catapultfr.com" || /^catapult-calling-[a-z0-9-]+\.vercel\.app$/.test(target.hostname)) ||
    target.pathname !== "/api/employee-cat-assist" || target.search || target.hash) return null;
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(target, { method: "POST", cache: "no-store", signal: controller.signal, redirect: "error",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
      body: JSON.stringify({ client, system, messages }) });
    if (!response.ok) return null;
    const raw = await response.text();
    if (raw.length > 16_000) return null;
    const b = JSON.parse(raw);
    return typeof b.text === "string" && b.text.trim() && b.text.length <= 8000 ? b.text.trim() : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

export async function answerDashboardQuestion(client: PortalClient, body: AssistantRequest) {
  const question = body.messages[body.messages.length - 1].content;
  const q = question.toLowerCase();
  const capacity = capacityCountIntent(question);
  if (capacity) {
    if ("clarify" in capacity) return { answer: 'I can count the complete current file by a giving-capacity minimum. Ask, for example, “How many prospects have giving capacity of $500k plus?” For assigned-only records, say “Campaign Prospects”. Please use one inclusive minimum (at least / plus / or more), without other filters; I will not guess a range, strict comparison or a different financial measure.', limited: false };
    const view = await readCurrentDashboardExportView(client);
    const result = capacityCount(buildReportRows(view.data, view.state, view.tracking), capacity);
    const scope = capacity.assigned ? "assigned Campaign Prospects" : "prospects in the full current file";
    return { answer: `${client.toUpperCase()}: ${result.count.toLocaleString("en-US")} ${scope} have recorded giving capacity of ${usd(capacity.threshold)} or more.\n\nCounted all ${result.total.toLocaleString("en-US")} current records${capacity.assigned ? " with an effective primary or secondary solicitor" : ", assigned or not"}, across all statuses. ${result.unknown.toLocaleString("en-US")} have blank or unreadable capacity and are not counted.\n\nThis uses current capacity text, including staff edits and DonorSearch letter-coded bands, with an inclusive range lower bound—not a midpoint. Merged/deleted records and separate PIR-reference values are excluded. This is giving capacity, not personal net worth, Campaign Ask, lifetime giving or gift-chart coverage.`, limited: false };

  }
  const assignments = assignmentListIntent(body.messages);
  if (assignments) {
    if (assignments === "clarify") return { answer: 'I can list all current prospects with either solicitor assigned, including their primary and secondary solicitors. Ask “Which prospects have assigned solicitors?” For a named-solicitor selection, open Portfolio or Campaign Prospects and choose that solicitor.', limited: false };
    const view = await readCurrentDashboardExportView(client);
    return { answer: assignedProspectAnswer(client, view.projection.index), limited: false };
  }
  const idMatch = /\bcptid\s*[:#]?\s*([1-9]\d{0,9})\b/i.exec(question);
  const selectedId = idMatch ? Number(idMatch[1]) : body.recordId;
  const financial = /\b(?:progress|raised|secured|committed|commitments?|cash|received|outstanding|pledge[ds]?|remaining|goal|given|gifts?)\b/i.test(question);
  const featureHelp = /\b(?:where|how)\b.*\b(?:enter|add|edit|save|build|download|upload|use|open|find)\b|\b(?:feature|report)\s+help\b/i.test(question);
  const advice = /^(?:how (?:do|should|can)|explain|can you explain|what (?:is|are) (?:a|an|the best))/i.test(question);
  const recordReference = !!idMatch || /\b(?:this|that|selected)\s+(?:prospect|donor|record)\b|\b(?:they|their|them|he|she|his|her|notes)\b/i.test(question);
  const campaignReference = /\b(?:our|overall|whole|all)\b|\bcampaign\s+(?:progress|total)\b|\bgift.chart\s+coverage\b/i.test(question);
  const recordScope = !!selectedId && !featureHelp && (recordReference || (!campaignReference && financial && !advice));
  // Feature instructions and selected-record questions must never silently turn
  // into whole-campaign totals merely because they mention a gift or pledge.
  const chart = !featureHelp && !recordScope && /(?:show|our|current|coverage|how many).*(?:gift.chart|gc2p)|(?:gift.chart|gc2p).*coverage/i.test(question);
  const progress = !chart && !featureHelp && !recordScope && financial && !/^(?:how (?:do|should|can)|what is a )/i.test(question);
  if (progress || chart) {
    const view = await readCurrentDashboardExportView(client);
    const cfg = PORTAL_V2[client], goal = (view.state as typeof view.state & { goal?: number }).goal ?? cfg.goal;
    if (progress) {
      const c = campaignByLevel(cfg.chart(goal), view.state.gifts);
      return { answer: `${client.toUpperCase()} · Saved campaign progress\n\nTotal commitments secured (not cash received): ${usd(c.raised)} of the ${usd(goal)} goal.\nCash received: ${usd(c.totalGifts)}.\nOutstanding pledge balance (not cash received): ${usd(c.outstandingPledges)}.\nPledge face value: ${usd(c.totalPledges)}. This is not additional cash and is not the outstanding balance.\n\nThese are the Campaign Progress owner's totals, using the larger of each donor’s gifts and pledges so pledge payments are not double counted. Outstanding is the unreceived portion of those same secured commitments, calculated by that owner.`, limited: false };
    }
    const snapshot = await view.snapshot(), context = { snapshot, index: view.projection.index, tracking: view.tracking };
    const chartModel = buildDashboardExportModel(client, { ...context, table: "GiftChartTab.0", parameters: { goal } });
    const summary = payloadText(tableExportPayload(chartModel, { kind: "table", table: "GiftChartTab.0" }), 30, 6000);
    const coverage = dashboardCoverage(client, goal, snapshot, view.projection.index, view.tracking)
      .map(r => `${usd(r.level)}: ${r.prospects} prospects listed in saved GC2P`);
    return { answer: `${client.toUpperCase()} · Gift chart and coverage at the saved/default goal ${usd(goal)} (not an unsaved goal slider).\n\n${summary}\n\n${coverage.join("\n")}\n\nProspects listed, gifts needed and commitments secured are different measures. Coverage uses this dashboard’s existing GC2P seating owner, including its exclusions and ask rules.`, limited: false };
  }
  let facts = `Client: ${client.toUpperCase()}. No prospect facts loaded for this question. Do not invent client data.`;
  if (recordScope && selectedId && Number.isInteger(selectedId) && selectedId <= 2147483647) {
    const p = await reconstructDashboardExport(client, { kind: "report", query: { fields: ["cptid","name","status","solicitor","solicitor2","campaignPledged","campaignReceived","notes"], filters: [{field:"cptid",op:"equals",value:String(selectedId)}], top: 1 } }, { title: "Selected prospect: saved facts and substantive notes" });
    if (financial && !advice && !/\bnotes?\b/i.test(question)) {
      const keep = p.cols.map((c,i) => /^(?:CPTID|Name|Campaign pledges|Campaign gifts received)$/.test(c.label) ? i : -1).filter(i=>i>=0);
      const values = {...p, cols:keep.map(i=>p.cols[i]), sections:p.sections.map(section=>({...section,rows:section.rows.map(row=>keep.map(i=>row[i]))}))};
      return { answer: `Selected prospect only — not a campaign-wide total.\n\n${payloadText(values,1)}\n\nCampaign pledges are pledge face values; received gifts are cash already received. Do not add the two together. No outstanding balance is calculated from this record report.`, limited:false };
    }
    facts = `${facts}\n${payloadText(p, 1)}\n${p.sections.some(s => s.rows.length) ? "" : "No current record matched this CPTID. It may be merged or deleted. Do not invent a record."}`;
  } else if (!featureHelp && /\bportfolio|solicitor|assignments\b/.test(q)) {
    const m = /(?:portfolio\s+(?:for|of)|solicitor)\s+["“]?([^"”?!\n]{1,100})["”]?\s*[?!.]*$/i.exec(question);
    const p = await reconstructDashboardExport(client, { kind: "portfolio", solicitor: m?.[1]?.trim() ?? "", summary: !m }, {});
    facts = `${facts}\n${payloadText(p)}\nPortfolio selection includes effective primary OR secondary assignments. All statuses, not just screened pools. Rows may be truncated.`;
  } else if (!featureHelp && /\bprospect|donor|notes|record\b/.test(q) && !/^(?:how (?:do|should|can)|what is a )/i.test(q)) {
    const m = /(?:find|search(?: for)?|prospect(?: named)?)\s+["“]([^"”]{1,100})["”]/i.exec(question);
    if (m) {
      const p = await reconstructDashboardExport(client, { kind: "report", query: { fields: ["cptid","name","status","solicitor","solicitor2","notes"], filters: [{field:"name",op:"contains",value:m[1]}], top: 21 } }, { title: "Matching saved prospects (bounded, not a full-file count)" });
      facts = `${facts}\n${payloadText(p,20)}`;
    } else facts += '\nAsk the user to open a prospect record, supply CPTID, or ask Find "Full Name". No full-file counts available in this context.';
  }
  const help = topicsFor(client).map(t => ({ t, score: question.toLowerCase().split(/\W+/).filter(w=>w.length>3 && `${t.title} ${t.summary}`.toLowerCase().includes(w)).length }))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3).map(({t})=>`${t.title}\n${t.summary}\n${t.steps.join("\n")}\n${(t.notes??[]).join("\n")}`).join("\n\n").slice(0,4000);
  const topics = retrieve(question);
  const prompt = buildAssistantPrompt(topics, `Active employee dashboard: ${client.toUpperCase()}. Read-only. Answer ONLY about this client's data, never another client. Never claim to edit anything. Do not compute financial totals, outstanding balances or chart counts from partial records. For financial arithmetic or forecasts not present here, do not calculate or guess: explain that exact current totals require a campaign-progress question and projections need staff review. Use Campaign Progress and Gift Chart controls for exact current totals.\nDashboard feature help:\n${help}`, retrieveWebsite(question), facts);
  const text = await complete(client, prompt.system, body.messages);
  return { answer: text ?? `CAT’s AI connection is not available in this preview. I cannot yet interpret your question about saved records.\n\n${help || fallbackAnswer(topics)}`, limited: !text };
}
