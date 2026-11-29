import { LAUNCH_CURRENCY } from "./us-currency";
// Private, versioned campaign setup. Optional on old records; no migration rewrites.
import { seatGiftChart } from "@/lib/demo-dashboard/gift-chart-seating";
import type { CampaignInfo, NamingOpp } from "./campaign-info";
import type { TenantRecord } from "./tenant";
export const POWERED_BY = "Powered by Catapult Launch · catapultfr.com";
export const POWERED_URL = "https://catapultfr.com";
export const MAX_CAMPAIGN_BYTES = 3_500_000;
export const MAX_ATTACHMENT_BYTES = 2_000_000;
export type SetupAttachment = { id: string; name: string; type: string; size: number; data: string; category: string; visibility: "internal" | "approved" };
export type CampaignSetup = { version: 1; step: number; completed?: boolean; values: Record<string, string>; logo?: string; attachments: SetupAttachment[] };
export const setupOf = (i?: Partial<CampaignInfo>): CampaignSetup => ({ version: 1, step: 0, attachments: [], ...i?.setup, values: { ...i?.setup?.values, currency: LAUNCH_CURRENCY } });
export const safeColor = (s?: string, fallback = "#0E1E31") => /^#[0-9a-f]{6}$/i.test(s ?? "") ? s! : fallback;
export const safeLogo = (s?: string) => typeof s === "string" && s.length <= 350_000 && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(s) ? s : undefined;
export function safeWebUrl(s?: string): string | undefined { try { const u = new URL(s ?? ""); return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password ? u.href : undefined; } catch { return undefined; } }
export const clientBrand = (i: Partial<CampaignInfo> | undefined, org: string) => ({ org: i?.orgName || org, mark: "", launch: true, logo: safeLogo(i?.setup?.logo), primary: safeColor(i?.setup?.values.primary), accent: safeColor(i?.setup?.values.accent, "#B28C46"), currency: LAUNCH_CURRENCY, campaign: i?.projectName || "" });
export function essentialGaps(i: CampaignInfo, goal: number): string[] {
 const v = setupOf(i).values;
 return [!i.orgName.trim() && "Organization name", !i.projectName.trim() && "Campaign name", !(goal >= 100_000 && goal <= 500_000_000) && "Goal ($100,000–$500,000,000)", !i.contactName.trim() && "Campaign contact", !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(i.contactEmail) && "Valid contact email", !v.phase && "Campaign phase", !v.goalStatus && "Preliminary or approved goal"].filter(Boolean) as string[];
}
export function setupChecklist(i: CampaignInfo): { label: string; done: boolean }[] { const s = setupOf(i), v = s.values; return [
 { label: "Organization identity and website", done: !!(s.logo && safeWebUrl(v.website)) },
 { label: "Campaign purpose and timeline", done: !!(i.project && i.timeline && v.campaignType) },
 { label: "Case need, beneficiaries, timing and outcomes", done: !!(i.need && v.beneficiaries && v.whyNow && i.impact.length && v.consequence) },
 { label: "Budget and secured-funding review", done: !!(v.budget && v.fundingSource) },
 { label: "Naming and recognition policy", done: !!(v.naming && v.recognition && v.publication) },
 { label: "Team and material approvals", done: !!(v.team && v.approvals) },
 ]; }
/** Setup funding is planning context only. It never mutates the donor ledger. */
export function fundingSummary(t: TenantRecord) { const v = setupOf(t.info).values; const received = t.gifts.filter(g => g.kind === "gift").reduce((a,g) => a+g.amount,0), pledges = t.gifts.filter(g => g.kind === "pledge").reduce((a,g) => a+g.amount,0); const amount = (s?: string) => Number.isFinite(Number(s)) && Number(s) >= 0 ? Number(s) : 0; const cash = v.fundingSource === "setup" ? amount(v.cash) : received, outstanding = v.fundingSource === "setup" ? amount(v.pledges) : pledges, other = amount(v.otherFunding); return { cash, outstanding, other, total: cash+outstanding+other, gap: Math.max(0,t.goal-cash-outstanding-other) }; }
export function campaignSizeError(c: unknown): string | null { return new TextEncoder().encode(JSON.stringify(c)).length > MAX_CAMPAIGN_BYTES ? "Campaign is too large to save. Remove an attachment or use a smaller file (3.5MB total campaign limit)." : null; }

/** Use the displayed Gift Chart + GC2P owner, not the separate planning house chart. */
export const setupGiftChartRows = (goal: number) => seatGiftChart(goal, []).map(seat => seat.row);
/** Raw text stays in setup.values.naming; this typed projection retains donor-facing availability. */
export function parseNamingInventory(raw: string): NamingOpp[] {
 return raw.split("\n").map(line=>line.split("|").map(part=>part.trim())).filter(p=>p[0]&&p[1]&&Number.isFinite(Number(p[1].replace(/[$,]/g,"")))&&Number(p[1].replace(/[$,]/g,""))>=0).map(p=>({name:p[0],amount:Number(p[1].replace(/[$,]/g,"")),status:(["available","reserved","committed"].includes(p[2]?.toLowerCase())?p[2].toLowerCase():"review") as NamingOpp["status"]}));
}
