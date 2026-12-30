// Launch-only kit projection. Money and seating are read from their existing owners.
import type { Donor } from "@/lib/demo-dashboard/data";
import { campaignTotals } from "@/lib/demo-dashboard/data";
import { seatGiftChart } from "@/lib/demo-dashboard/gift-chart-seating";
import { buildGiftChart } from "@/lib/gift-chart";
import { generateCase, generateFaq, missing, type CampaignInfo, type CaseDoc, type Faq } from "./campaign-info";
import { narrativeSource, type NarrativeDraft } from "./narrative";
import { launchMoney } from "./us-currency";

export const KIT_REVIEW_NOTICE = "Draft for review. Confirm facts, goal, permissions and gift language with your organization before sharing. Obtain appropriate board, finance and legal review; this material is not legal or tax advice. Downloading does not approve or publish it.";
export type NextAction = { id: string; title: string; owner: string; due: string; status: "not_started" | "in_progress" | "held" | "done"; notes: string };
export type KitSource = { goal: number; fields: Record<string, string> };
export type KitVersion = { id: string; at: string; label: string; source: KitSource; caseDoc: CaseDoc; faq: Faq[]; caseDraft?: NarrativeDraft };
export type CampaignKitState = { actions: NextAction[]; versions: KitVersion[] };
export const actionStatus = { not_started: "Not started", in_progress: "In progress", held: "Held", done: "Done" };

/** No source attachments, image bytes, prospect names or notes in a fact comparison. */
export function kitSource(info: CampaignInfo, goal: number): KitSource {
  return { goal, fields: {
    organization: info.orgName, campaign: info.projectName, mission: info.mission, story: info.story,
    need: info.need, project: info.project, location: info.location, timeline: info.timeline, founded: info.founded,
    impact: JSON.stringify(info.impact), approvedFacts: JSON.stringify(info.facts), budget: JSON.stringify(info.budget),
    beneficiaries: info.setup?.values.beneficiaries || "", whyNow: info.setup?.values.whyNow || "",
    consequence: info.setup?.values.consequence || "", goalStatus: info.setup?.values.goalStatus || "approved",
    leadership: JSON.stringify(info.leadership), naming: JSON.stringify(info.naming),
    contact: JSON.stringify([info.contactName, info.contactEmail]), pledgeYears: String(info.pledgeYears),
    additionalFaqs: JSON.stringify(info.extraFaqs),
  } };
}
export function compareKitSources(previous: KitSource | undefined, current: KitSource) {
  if (!previous) return [];
  const keys = Array.from(new Set([...Object.keys(previous.fields), ...Object.keys(current.fields)])).sort();
  return [
    ...(previous.goal !== current.goal ? [{ field: "Campaign goal", before: launchMoney(previous.goal), after: launchMoney(current.goal) }] : []),
    ...keys.filter(k => k !== "goal" && previous.fields[k] !== current.fields[k]).map(field => ({ field, before: previous.fields[field] || "Not set", after: current.fields[field] || "Not set" })),
  ];
}
export function recordKitVersion(info: CampaignInfo, goal: number, label: string, id: string, at: string): CampaignInfo {
  const prior = info.kit ?? { actions: [], versions: [] };
  const version: KitVersion = { id, at, label: label.trim() || "Reviewed campaign kit", source: kitSource(info, goal), caseDoc: generateCase(info, goal), faq: generateFaq(info, goal, buildGiftChart(goal)), ...(info.caseDraft ? { caseDraft: info.caseDraft } : {}) };
  // Copy the snapshot, not its editable object references. No implicit pruning.
  return { ...info, kit: { ...prior, versions: [...prior.versions, JSON.parse(JSON.stringify(version)) as KitVersion] } };
}
export function restoreVersionCase(info: CampaignInfo, version: KitVersion): CampaignInfo {
  // Restore text only. The old source fingerprint keeps the existing stale-facts warning accurate.
  const draft = version.caseDraft ?? { document: version.caseDoc, source: JSON.stringify(narrativeFactsFromVersion(version)), generatedAt: "" };
  return { ...info, caseDraft: JSON.parse(JSON.stringify(draft)) as NarrativeDraft };
}
function narrativeFactsFromVersion(version: KitVersion) {
  // A starting-template snapshot is intentionally stale on restore: do not falsely attest its provenance.
  return [{ id: "restored_kit_version", text: version.id }];
}
export function nextActionRows(actions: readonly NextAction[]) {
  return actions.map(a => [a.title, a.owner.trim() || "Unassigned", a.due || "Not set", actionStatus[a.status] || "Not started", a.notes]);
}
export function campaignCoverage(goal: number, donors: Donor[]) {
  const seats = seatGiftChart(goal, donors);
  return seats.map(s => {
    const committed = new Set(s.committed.map(d => d.cptid)).size;
    const open = new Set(s.prospects.map(d => d.cptid)).size;
    const giftsRemaining = s.row.gifts === null ? null : Math.max(s.row.gifts - committed, 0);
    const ratio = s.row.gifts && s.row.prospects !== null ? s.row.prospects / s.row.gifts : null;
    const remainingTarget = giftsRemaining === null || ratio === null ? null : Math.ceil(giftsRemaining * ratio);
    return {
      row: s.row, committed, open, giftsRemaining, ratio, remainingTarget,
      remainingGap: remainingTarget === null ? null : Math.max(remainingTarget - open, 0),
      committedAmount: s.committed.reduce((n,d) => n + (d.pledge?.amount ?? 0), 0),
    };
  });
}
export function campaignKit(info: CampaignInfo, goal: number, donors: Donor[]) {
  const progress = campaignTotals(donors, goal);
  const chart = buildGiftChart(goal);
  const coverage = campaignCoverage(goal, donors);
  const current = kitSource(info, goal), versions = info.kit?.versions ?? [], latest = versions[versions.length - 1];
  return {
    chart, progress, coverage, caseDoc: generateCase(info, goal), faq: generateFaq(info, goal, chart),
    actions: info.kit?.actions ?? [], versions, current, changes: compareKitSources(latest?.source, current),
    missing: missing(info), staleCase: !!info.caseDraft && info.caseDraft.source !== narrativeSource(info, goal, "case"),
    latest,
  };
}
export type CampaignKit = ReturnType<typeof campaignKit>;
