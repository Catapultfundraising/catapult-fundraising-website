import { launchMoney, launchMoneyText, launchDocument } from "./us-currency";
// Campaign planning kit: campaign information -> case for support, FAQ, survey call, public website page.
// Everything here is built ONLY from what the client entered or approved. Missing facts become visible [ADD: ...] markers; nothing is invented.
import { publicPhotos } from "./narrative";
import { POWERED_BY, POWERED_URL, safeColor, safeLogo, safeWebUrl } from "./onboarding";
import type { GiftChart } from "@/lib/gift-chart";
import { buildGiftChart } from "@/lib/gift-chart";

export type Leader = { name: string; role: string; bio: string };
export type BudgetLine = { label: string; amount: number };
export type NamingOpp = { name: string; amount: number; status?: "available" | "reserved" | "committed" | "review" };
export type Faq = { q: string; a: string };
export type SurveyResponse = { id: string; who: string; date: string; answers: Record<string, string>; comments?: string };
export type CampaignInfo = {
  kit?: import("./campaign-kit").CampaignKitState;
  caseDraft?: import("./narrative").NarrativeDraft;
  websiteDraft?: import("./narrative").NarrativeDraft;
  websiteSettings?: { showThermometer: boolean };
  websitePhotos?: import("./narrative").WebsitePhoto[];
  setup?: import("./onboarding").CampaignSetup;
  orgName: string; location: string; mission: string; founded: string; story: string; need: string; impact: string[];
  projectName: string; project: string; timeline: string; budget: BudgetLine[]; leadership: Leader[]; naming: NamingOpp[];
  pledgeYears: number; contactName: string; contactEmail: string;
  /** Facts the client has confirmed. Case and FAQ may use these. */
  facts: string[]; extraFaqs: Faq[]; docs: { name: string; text: string }[];
  survey: { questions: SurveyQuestion[]; responses: SurveyResponse[] };
};
export type SurveyQuestion = { id: string; text: string; options?: string[]; multi?: boolean };

export const EMPTY_INFO: CampaignInfo = {
  orgName: "", location: "", mission: "", founded: "", story: "", need: "", impact: [], projectName: "", project: "", timeline: "", budget: [], leadership: [], naming: [],
  pledgeYears: 5, contactName: "", contactEmail: "", facts: [], extraFaqs: [], docs: [], survey: { questions: [], responses: [] },
};
export const withInfo = (i?: Partial<CampaignInfo>): CampaignInfo => ({ ...EMPTY_INFO, ...(i ?? {}), survey: { questions: i?.survey?.questions?.length ? i.survey.questions : defaultSurvey(i?.orgName), responses: i?.survey?.responses ?? [] } });

export const usd = launchMoney;
const todo = (what: string) => `[ADD: ${what}]`;
const has = (s: string) => s.trim().length > 0;
const clean = (s: string) => launchMoneyText(s.trim().replace(/\s+/g, " "));

/** What is still missing before the drafts can go to donors. */
export function missing(i: CampaignInfo): string[] {
  const m: string[] = [];
  if (!has(i.orgName)) m.push("Organization name");
  if (!has(i.mission)) m.push("Mission");
  if (!has(i.story)) m.push("Organization story");
  if (!has(i.need)) m.push("The need");
  if (!has(i.projectName) || !has(i.project)) m.push("Project name and description");
  if (!i.impact.length) m.push("Results or impact");
  if (!i.budget.length) m.push("Project budget");
  if (!i.leadership.length) m.push("Leadership");
  if (!has(i.contactName) || !has(i.contactEmail)) m.push("Campaign contact");
  return m;
}

/** Sentences from uploaded documents that contain a number: candidates the client can approve as facts. Never added automatically. */
export function suggestFacts(docs: { name: string; text: string }[], approved: string[], limit = 25): { text: string; doc: string }[] {
  const seen = new Set(approved.map((a) => a.toLowerCase()));
  const out: { text: string; doc: string }[] = [];
  for (const d of docs) {
    for (const raw of d.text.replace(/\r/g, "").split(/(?<=[.!?])\s+|\n+/)) {
      const s = clean(raw);
      if (s.length < 40 || s.length > 300 || !/\d/.test(s) || seen.has(s.toLowerCase())) continue;
      seen.add(s.toLowerCase()); out.push({ text: s, doc: d.name });
      if (out.length >= limit) return out;
    }
  }
  return out;
}

export type CaseDoc = { title: string; sections: { heading: string; paras: string[] }[] };

/** Catapult case summary structure: need, proven pathway, impact, what the campaign does, leadership, mission. */
export function generateCase(i: CampaignInfo, goal: number): CaseDoc {
  if (i.caseDraft?.document) return launchDocument(i.caseDraft.document);
  const org = i.orgName || todo("organization name");
  const setup = i.setup?.values ?? {};
  const sections: CaseDoc["sections"] = [];
  sections.push({ heading: "", paras: [i.need ? clean(i.need) : todo("the need your community faces, in a few plain sentences")] });
  if (setup.beneficiaries) sections.push({ heading: "Who Benefits", paras: [clean(setup.beneficiaries)] });
  if (setup.whyNow) sections.push({ heading: "Why Now", paras: [clean(setup.whyNow)] });
  if (setup.consequence) sections.push({ heading: "Without This Investment", paras: [clean(setup.consequence)] });
  sections.push({ heading: `${org}: A Proven Pathway`, paras: [i.story ? clean(i.story) : todo("your history, who you serve, how long and how many"), ...(i.founded ? [`Founded: ${i.founded}.`] : [])] });
  sections.push({ heading: "Results That Matter", paras: i.impact.length ? i.impact.map(clean) : [todo("2 to 4 verified results, with numbers and the year")] });
  const proj = i.projectName ? `${i.projectName}` : todo("campaign name");
  const paras = [i.project ? clean(i.project) : todo("what the campaign will build or fund and who it will serve")];
  if (goal > 0) paras.push(`The ${setup.goalStatus === "preliminary" ? "preliminary " : ""}campaign goal is ${usd(goal)}.${i.timeline ? ` Timeline: ${clean(i.timeline)}` : ""}`);
  if (i.budget.length) paras.push("How the campaign will be used: " + i.budget.map((b) => `${b.label} (${usd(b.amount)})`).join("; ") + ".");
  sections.push({ heading: proj, paras });
  if (i.facts.length) sections.push({ heading: "By the Numbers", paras: i.facts.map(clean) });
  sections.push({ heading: "Leadership Committed to Success", paras: i.leadership.length ? i.leadership.map((l) => `${l.name}${l.role ? `, ${l.role}` : ""}: ${clean(l.bio)}`) : [todo("board chair, executive director or campaign chair and a short bio")] });
  sections.push({ heading: "Mission", paras: [i.mission ? clean(i.mission) : todo("mission statement")] });
  return launchDocument({ title: `${org} Case Summary`, sections });
}

export function generateFaq(i: CampaignInfo, goal: number, chart?: GiftChart): Faq[] {
  const org = i.orgName || todo("organization name");
  const c = chart ?? (goal > 0 ? buildGiftChart(goal) : undefined);
  const lead = c?.rows.find((r) => r.level);
  // Unversioned legacy rows retain their prior availability; new parsed rows always carry a status.
  const availableNaming = i.naming.filter(n => n.status === undefined || n.status === "available");
  const faq: Faq[] = [
    { q: `What is ${org}?`, a: [i.mission && clean(i.mission), i.story && clean(i.story)].filter(Boolean).join(" ") || todo("short description of the organization") },
    { q: "What is the campaign for?", a: i.project ? clean(i.project) : todo("what the campaign will fund") },
    { q: "Why is the campaign needed now?", a: i.need ? clean(i.need) : todo("why now: growth, demand, a deadline or a match") },
    { q: "What is the campaign goal?", a: goal > 0 ? `The goal is ${usd(goal)}.${i.budget.length ? " Funds will be used for: " + i.budget.map((b) => `${b.label} (${usd(b.amount)})`).join("; ") + "." : ""}` : todo("campaign goal") },
    { q: "How many gifts will it take to reach the goal?", a: c ? `A campaign like this is built on a small number of leadership gifts, supported by many gifts at every level. The planning chart starts with a lead gift of ${usd(lead?.level ?? 0)} and shows ${c.totalGifts.toLocaleString("en-US")} gifts across ${c.rows.filter((r) => r.level).length} named levels, plus many smaller gifts. Every gift matters.` : todo("campaign goal, so the gift chart can be built") },
    { q: "What is the timeline?", a: i.timeline ? clean(i.timeline) : todo("campaign start, public launch and completion dates") },
    { q: "Can I make a pledge and pay over time?", a: `Yes. Pledges can be paid over up to ${i.pledgeYears} years. Please talk with ${i.contactName || todo("campaign contact")} about what works for you.` },
    { q: "Are gifts tax-deductible?", a: `Please talk with your own tax adviser. ${org} should confirm its tax status and receipting language here: ${todo("tax status statement, approved by your finance team or counsel")}` },
    { q: "Will there be naming opportunities?", a: i.naming.length ? availableNaming.length ? "Yes. Current opportunities: " + availableNaming.map((n) => `${n.name} (${usd(n.amount)})`).join("; ") + ". Naming terms are set by the organization." : "No naming opportunities are currently listed as available. Contact the campaign office about recognition options." : todo("naming opportunities and amounts, or remove this question") },
    { q: "Who is leading the campaign?", a: i.leadership.length ? i.leadership.map((l) => `${l.name}${l.role ? `, ${l.role}` : ""}`).join("; ") + "." : todo("campaign chair or leadership") },
    { q: "How can I help?", a: `Consider a gift or pledge, introduce us to someone who cares about this work, or join the campaign effort. Contact ${i.contactName || todo("contact name")}${i.contactEmail ? ` at ${i.contactEmail}` : ""}.` },
    ...i.extraFaqs.filter((f) => has(f.q) && has(f.a)),
  ];
  return faq.map(f => ({ q: launchMoneyText(f.q), a: launchMoneyText(f.a) }));
}

export function defaultSurvey(org?: string): SurveyQuestion[] {
  const o = org?.trim() || "the organization";
  const yn = ["Yes", "No", "Maybe", "Don't know"];
  return [
    { id: "q1", text: `How would you describe the reputation and image of ${o} in the community?`, options: ["Very good", "Good", "Average", "Problematic", "Don't know"] },
    { id: "q2", text: "Do you believe the organization should move forward with this project?", options: yn },
    { id: "q3", text: "How compelling are the needs this project is intended to address?", options: ["Very compelling", "Compelling", "Somewhat compelling", "Not compelling", "Don't know"] },
    { id: "q4", text: "Which elements of the project resonate most with you? Select all that apply.", options: ["Impact on people served", "Community need", "Facilities or programs", "Economic benefit", "Other"], multi: true },
    { id: "q5", text: "Do you believe the organization can raise the campaign goal in private philanthropic support?", options: yn },
    { id: "q6", text: "The campaign will need leadership-level gifts. Do you believe gifts of that scale are available for this project?", options: yn },
    { id: "q7", text: "When this goes to campaign, would you consider being a donor?", options: yn },
    { id: "q8", text: "A Campaign Committee of 10 to 12 volunteers will guide the campaign. Would this interest you?", options: yn },
    { id: "q9", text: "Are you aware of individuals, corporations or foundations that may have the capacity and interest to support this project?", options: yn },
    { id: "q10", text: "Is there anything else you would like to share that we have not asked?" },
  ];
}

/** Tallies for the choice questions, for the survey summary. */
export function tally(i: CampaignInfo) {
  return i.survey.questions.filter((q) => q.options).map((q) => {
    const counts: Record<string, number> = Object.fromEntries(q.options!.map((o) => [o, 0]));
    for (const r of i.survey.responses) for (const a of (r.answers[q.id] ?? "").split("|").filter(Boolean)) counts[a] = (counts[a] ?? 0) + 1;
    return { q, counts };
  });
}

/** Gift chart coverage: gifts and prospects needed at each level against open seated prospects. */
export function coverage(goal: number, openSeats: Record<number, number>, seated: Record<number, number>) {
  const c = buildGiftChart(goal);
  return c.rows.filter((r) => r.level).map((r) => {
    const have = seated[r.level!] ?? 0;
    return { level: r.level!, giftsNeeded: r.gifts!, prospectsNeeded: r.prospects!, prospectsIdentified: have, gap: Math.max(r.prospects! - have, 0), openSlots: openSeats[r.level!] ?? 0 };
  });
}

const esc = (s: string) => launchMoneyText(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
/** Self-contained public campaign page. Contains only approved public content: no donor, prospect or private data. */
export function websiteHtml(i: CampaignInfo, goal: number, raised: number | null, showThermometer: boolean): string {
  const cs = launchDocument(i.websiteDraft?.document ?? generateCase(i, goal)), faq = generateFaq(i, goal).filter((f) => !f.a.includes("[ADD:"));
  const pct = goal > 0 && raised !== null ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
  const body = cs.sections.filter((s) => !s.paras.some((p) => p.includes("[ADD:"))).map((s) => `${s.heading ? `<h2>${esc(s.heading)}</h2>` : ""}${s.paras.map((p) => `<p>${esc(p)}</p>`).join("")}`).join("");
  const pictures = (placement: "hero" | "story") => publicPhotos(i).filter(p => p.placement === placement).map(p => `<figure><img src="${p.data}" alt="${esc(p.alt)}" style="max-width:100%;height:auto;border-radius:6px">${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ""}</figure>`).join("");
  const v = i.setup?.values ?? {};
  const giving = safeWebUrl(v.givingUrl);
  const cta = giving ? `<a class="cta" href="${esc(giving)}">Make a gift</a>` : i.contactEmail ? `<a class="cta" href="mailto:${esc(i.contactEmail)}?subject=${encodeURIComponent((i.projectName || "Campaign") + " gift or pledge")}">Make a gift or pledge</a>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(i.websiteDraft?.document.title || i.projectName || i.orgName || "Campaign")}</title>
<style>body{margin:0;font:17px/1.7 Manrope,Arial,sans-serif;color:#0e1e31;background:#ffffff}header{background:#ffffff;color:${safeColor(v.primary)};border-bottom:4px solid ${safeColor(v.accent,"#B28C46")};padding:48px 24px;text-align:center}header h1{margin:0 0 8px;font-size:34px}header p{margin:0;color:#5a6675}main{max-width:760px;margin:0 auto;padding:32px 24px}h1,h2{font-family:Fraunces,Georgia,serif}figcaption{font-size:14px;color:#5a6675;margin-top:8px}figure{margin:24px 0}h2{border-bottom:2px solid ${safeColor(v.accent,"#B28C46")};padding-bottom:6px;margin-top:36px}.cta{display:inline-block;background:${safeColor(v.accent,"#B28C46")};color:#0e1e31;padding:12px 22px;font-weight:bold;text-decoration:none;border-radius:6px;margin:12px 0}.bar{background:#dce1e7;border-radius:8px;height:22px;overflow:hidden}.bar>div{background:${safeColor(v.accent,"#B28C46")};height:100%}details{border-bottom:1px solid #dce1e7;padding:10px 0}summary{cursor:pointer;font-weight:bold}footer{text-align:center;color:#5a6675;font-size:13px;padding:24px}@media print{body{padding-bottom:45px}footer{position:fixed;bottom:0;left:0;right:0;background:#fff;padding:8px}figure{break-inside:avoid}p{orphans:3;widows:3}} </style></head><body>
<header>${safeLogo(i.setup?.logo) ? `<img src="${i.setup!.logo}" alt="${esc(i.orgName)} logo" style="max-width:240px;max-height:100px;width:auto;height:auto">` : ""}<h1>${esc(i.websiteDraft?.document.title || i.projectName || i.orgName)}</h1><p>${esc(i.orgName)}${i.location ? " · " + esc(i.location) : ""}</p></header><main>
${showThermometer && goal > 0 && raised !== null ? `<div role="img" aria-label="${pct}% of goal"><p><strong>${usd(raised)}</strong> committed toward ${usd(goal)}</p><div class="bar"><div style="width:${pct}%"></div></div></div>` : ""}
${pictures("hero")}${cta}${body}${pictures("story")}<h2>Frequently Asked Questions</h2>${faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}${cta}</main><footer>${esc(i.orgName)}<br><a href="${POWERED_URL}">${POWERED_BY}</a></footer></body></html>`;
}

export function surveyScript(i: CampaignInfo): string {
  const intro = `Thank you for sharing your perspective${i.projectName ? ` on ${i.projectName}` : ""}. Your responses will help assess community support and philanthropic potential. Please select the response that best reflects your views.`;
  return launchMoneyText([`${i.orgName || "Organization"} Donor Assessment Survey Call`, "", intro, "", ...i.survey.questions.flatMap((q, n) => [`${n + 1}. ${q.text}`, ...(q.options ? ["   " + q.options.map((o) => `☐ ${o}`).join("   ")] : []), "   Comments: ____________________________________", ""])].join("\n"));
}
