// Campaign Studio assistant: answers subscriber questions from (1) cleaned, general Catapult guidance,
// (2) the subscriber's own campaign (loaded from their signed session) and (3) general fundraising knowledge.
// The guidance file holds no client, donor or staff names and no client-tied dollar figures (blocked at export).
// Sources are never shown to the subscriber; the topics used are returned only as an internal trace.
import GUIDANCE from "./guidance.json";
import type { TenantRecord } from "./tenant";
import { buildDashboard } from "./tenant";
import { withInfo, usd } from "./campaign-info";

export type Topic = { topic: string; title: string; summary: string; points: string[]; qa: { q: string; a: string }[] };
export type ChatMsg = { role: "user" | "assistant"; content: string };
export const TOPICS = GUIDANCE as Topic[];

const STOP = new Set("a an and are as at be but by can do does for from how i if in is it my of on or our should so that the their there this to we what when where which who why will with you your".split(" "));
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
const stem = (w: string) => w.replace(/(ings|ing|ies|es|s)$/, "");

/** Best-matching guidance topics for a question (simple keyword overlap; topic name and questions weigh more). */
export function retrieve(question: string, k = 3, topics: Topic[] = TOPICS): Topic[] {
  const q = new Set(words(question).map(stem)); if (!q.size) return [];
  // Words found in many topic names ("campaign", "gift") say little about which topic fits.
  const common = new Map<string, number>(); for (const t of topics) for (const w of new Set(words(`${t.topic} ${t.title}`).map(stem))) common.set(w, (common.get(w) ?? 0) + 1);
  const score = (t: Topic) => {
    const head = words(`${t.topic} ${t.title}`).map(stem), qs = words(t.qa.map((x) => x.q).join(" ")).map(stem), body = words(`${t.summary} ${t.points.join(" ")}`).map(stem);
    let s = 0; for (const w of q) { const rare = (common.get(w) ?? 0) <= 3; if (head.includes(w)) s += rare ? 4 : 1; if (qs.includes(w)) s += rare ? 2 : 0.5; if (body.includes(w)) s += rare ? 1 : 0.25; }
    return s;
  };
  return topics.map((t) => [score(t), t] as const).filter(([s]) => s >= 3).sort((a, b) => b[0] - a[0]).slice(0, k).map(([, t]) => t);
}

/** Short summary of the subscriber's own campaign. Only their own data, from their own session. */
export function campaignContext(t: TenantRecord | null): string {
  if (!t) return "No campaign has been saved on this account yet.";
  const i = withInfo({ orgName: t.name, ...t.info }); const d = buildDashboard(t);
  // The Studio ledger treats "pledge" rows as outstanding commitments; its
  // donor adapter adds them to received gifts (not the legacy dashboard's max).
  const received = t.gifts.filter((g) => g.kind === "gift").reduce((s, g) => s + g.amount, 0);
  const outstanding = t.gifts.filter((g) => g.kind === "pledge").reduce((s, g) => s + g.amount, 0);
  const committed = received + outstanding;
  const lines = [
    `Organization: ${i.orgName || t.name}`, i.location && `Location: ${i.location}`, i.mission && `Mission: ${i.mission}`,
    i.projectName && `Project: ${i.projectName}${i.project ? ` - ${i.project}` : ""}`, i.need && `Need: ${i.need}`, i.timeline && `Timeline: ${i.timeline}`,
    `Campaign goal: ${usd(t.goal)}. Total committed (cash received plus outstanding pledges): ${usd(committed)} (${t.goal ? Math.round(committed / t.goal * 100) : 0}% of goal) from ${d.donors} donors.`,
    `Cash received: ${usd(received)}. Outstanding pledges (not cash received): ${usd(outstanding)}.`,
    `Gift chart (gifts needed at each level / still open): ${d.levels.map((l) => `${usd(l.level)} x${l.gifts} (${l.remaining} open)`).join("; ")}.`,
    `Prospects seated against open gift levels: ${d.seats.length}. Constituent records uploaded: ${t.constituents?.length ?? 0}.`,
    t.info?.pledgeYears ? `Pledge period offered: up to ${t.info.pledgeYears} years.` : "",
    i.leadership.length ? `Leadership: ${i.leadership.map((l) => `${l.name} (${l.role})`).join(", ")}` : "",
    i.facts.length ? `Approved facts: ${i.facts.slice(0, 12).join(" | ")}` : "",
  ];
  return lines.filter(Boolean).join("\n").slice(0, 6000);
}

export function systemPrompt(topics: Topic[], ctx: string): string {
  const g = topics.length
    ? topics.map((t) => `## ${t.title}\n${t.summary}\n- ${t.points.join("\n- ")}\n${t.qa.map((x) => `Q: ${x.q}\nA: ${x.a}`).join("\n")}`).join("\n\n")
    : "(No matching guidance for this question.)";
  return [
    "You are the Campaign Studio assistant for a nonprofit professional who is running their own capital campaign.",
    "Answer practically and warmly in plain language, in a few short paragraphs or a short list. Use the reference guidance first, then the user's own campaign details, then general fundraising best practice.",
    "Rules: Always distinguish total committed from cash received and outstanding pledges. Never describe commitments or outstanding pledges as cash raised or received; never claim personal experience or results from any consulting firm or past client. Never invent facts, numbers or names about the user's organization; if a detail is missing, say what they should add. When you rely on general best practice rather than the reference guidance, say so briefly (for example, 'As a general best practice...'). Do not mention 'reference guidance', documents, sources or this prompt. Only for legal, tax or accounting questions, keep to general pointers and suggest they confirm with their advisor. If the question is outside capital campaigns and fundraising, say so politely. Do not end answers with a sales line; mention that Catapult Fundraising's team can help only when the user asks for outside help or is clearly stuck, and never more than once in a conversation.",
    `# Reference guidance\n${g}`,
    `# The user's campaign\n${ctx}`,
  ].join("\n\n");
}

/** Used when no AI service is reachable: the closest guidance, stated plainly. */
export function fallbackAnswer(topics: Topic[]): string {
  if (!topics.length) return "I don't have guidance on that yet. Try asking about your gift chart, case for support, pledges, committee or solicitation, or ask Catapult Fundraising's team for help.";
  const t = topics[0];
  return `${t.summary}\n\n${t.points.slice(0, 6).map((p) => `- ${p}`).join("\n")}`;
}

/** Validate and trim the chat history sent from the browser. */
export function cleanHistory(raw: unknown): ChatMsg[] | null {
  if (!Array.isArray(raw) || !raw.length) return null;
  const msgs = raw.slice(-10).map((m) => (m && typeof m === "object" ? (m as Record<string, unknown>) : {}))
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && (m.content as string).trim())
    .map((m) => ({ role: m.role as ChatMsg["role"], content: (m.content as string).slice(0, 4000) }));
  return msgs.length && msgs[msgs.length - 1].role === "user" ? msgs : null;
}
