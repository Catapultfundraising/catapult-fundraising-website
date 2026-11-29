import { chartAnswer, prospectContext } from "@/lib/campaign-platform/prospect-answers";
import { NextResponse } from "next/server";
import { getStore, currentSession } from "@/lib/campaign-platform/server";
import { retrieve, campaignContext, buildAssistantPrompt, fallbackAnswer, cleanHistory, type ChatMsg } from "@/lib/campaign-platform/assistant";

import { retrieveWebsite } from "@/lib/campaign-platform/website-knowledge.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The AI call runs where a key already exists: OPENAI_API_KEY on this project if ever set, otherwise Catapult Engage
// (bearer PORTAL_WRITE_SECRET, same channel as the campaign store). No new secret is needed.
async function complete(system: string, messages: ChatMsg[]): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY;
  if (key) {
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.3, max_tokens: 700, messages: [{ role: "system", content: system }, ...messages] }) });
    const j = await r.json().catch(() => ({})); return r.ok ? (j.choices?.[0]?.message?.content ?? null) : null;
  }
  const secret = process.env.PORTAL_WRITE_SECRET; if (!secret) return null;
  const url = process.env.ENGAGE_CAMPAIGN_URL || "https://engage.catapultfr.com/api/campaign-platform";
  const r = await fetch(url, { method: "POST", cache: "no-store", headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" }, body: JSON.stringify({ action: "assist", system, messages }) });
  const j = await r.json().catch(() => ({})); return r.ok && typeof j.text === "string" ? j.text : null;
}

export async function POST(req: Request) {
  const s = await currentSession(); if (!s) return NextResponse.json({ error: "Sign in to Ask Edge" }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { campaignId?: unknown; messages?: unknown } | null;
  const messages = cleanHistory(b?.messages); if (!messages) return NextResponse.json({ error: "Ask a question" }, { status: 400 });
  const question = messages[messages.length - 1].content;
  // The campaign is always loaded through the caller's own session, never taken from the request body.
  const store = await getStore();
  const campaign = typeof b?.campaignId === "string" && b.campaignId.length <= 64 ? await store.getCampaign(s, b.campaignId).catch(() => null) : null;
  const exact = chartAnswer(campaign, messages);
  if (exact !== null) return NextResponse.json({ answer: exact, limited: false });
  const topics = retrieve(question);
  const prompt = buildAssistantPrompt(topics, campaignContext(campaign), retrieveWebsite(question), prospectContext(campaign, question));
  let text: string | null = null;
  try { text = await complete(prompt.system, messages); } catch { text = null; }
  // Internal trace only (server log): which guidance topics were used. Never returned to the subscriber.
  console.log(JSON.stringify({ cpAssistant: { tenant: s.tenantId, topics: topics.map((t) => t.topic), website: prompt.websiteUsed.map((c) => ({ id: c.id, url: c.url })), ai: !!text } }));
  return NextResponse.json({ answer: text ?? fallbackAnswer(topics), limited: !text });
}
