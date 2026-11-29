import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
import { AccessError, validCampaignId, type CampaignRef } from "@/lib/campaign-platform/access-model";
import type { Session } from "@/lib/campaign-platform/store";
import { chartAnswer, prospectContext } from "@/lib/campaign-platform/prospect-answers";
import { NextResponse } from "next/server";
import { getStore, currentSession } from "@/lib/campaign-platform/server";
import { retrieve, campaignContext, buildAssistantPrompt, fallbackAnswer, cleanHistory, type ChatMsg } from "@/lib/campaign-platform/assistant";

import { retrieveWebsite } from "@/lib/campaign-platform/website-knowledge.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The AI call runs where a key already exists: OPENAI_API_KEY on this project if ever set, otherwise Catapult Engage
// (bearer PORTAL_WRITE_SECRET, same channel as the campaign store). No new secret is needed.
async function complete(system: string, messages: ChatMsg[],actor:Session,ref?:CampaignRef): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY;
  if (key) {
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.3, max_tokens: 700, messages: [{ role: "system", content: system }, ...messages] }) });
    const j = await r.json().catch(() => ({})); return r.ok ? (j.choices?.[0]?.message?.content ?? null) : null;
  }
  const secret = process.env.PORTAL_WRITE_SECRET; if (!secret) return null;
  const url = process.env.ENGAGE_CAMPAIGN_URL || "https://engage.catapultfr.com/api/campaign-platform";
  const r = await fetch(url, { method: "POST", cache: "no-store", headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" }, body: JSON.stringify({ action: "assist", system, messages, actor, ref }) });
  const j = await r.json().catch(() => ({})); return r.ok && typeof j.text === "string" ? j.text : null;
}

export async function POST(req: Request) {
  const s = await currentSession(); if (!s) return NextResponse.json({ error: "Sign in to Ask CAT" }, { status: 401 });
  if(!sameOriginJson(req))return NextResponse.json({error:"Same-origin JSON required"},{status:400});
  const b = (await req.json().catch(() => null)) as { campaignId?: unknown; ownerTenant?:unknown; messages?: unknown } | null;
  const messages = cleanHistory(b?.messages); if (!messages) return NextResponse.json({ error: "Ask a question" }, { status: 400 });
  const question = messages[messages.length - 1].content;
  // The campaign is always loaded through the caller's own session, never taken from the request body.
  const store = await getStore();
  const requested=b?.campaignId!==undefined;
  if(requested&&!validCampaignId(b?.campaignId))return NextResponse.json({error:"Invalid campaign reference."},{status:400});
  const ref=requested?{id:b!.campaignId as string,tenantId:typeof b?.ownerTenant==="string"?b.ownerTenant:s.tenantId}:undefined;
  let campaign=null;
  try{if(ref){campaign=await store.getCampaign(s,ref.id,ref.tenantId);if(!campaign)throw new AccessError("denied","Campaign access denied.");}}catch(e){return accessFailure(e);}
  const exact = chartAnswer(campaign, messages);
  if (exact !== null) return NextResponse.json({ answer: exact, limited: false },{headers:{"cache-control":"no-store"}});
  const topics = retrieve(question);
  const prompt = buildAssistantPrompt(topics, campaignContext(campaign), retrieveWebsite(question), prospectContext(campaign, question));
  let text: string | null = null;
  try { text = await complete(prompt.system, messages,s,ref); } catch { text = null; }
  try{if(ref)await store.access(s,{op:"check",ref});}catch(e){return accessFailure(e);}
  // Internal trace only (server log): which guidance topics were used. Never returned to the subscriber.
  console.log(JSON.stringify({ cpAssistant: { tenant: s.tenantId, topics: topics.map((t) => t.topic), website: prompt.websiteUsed.map((c) => ({ id: c.id, url: c.url })), ai: !!text } }));
  return NextResponse.json({ answer: text ?? fallbackAnswer(topics), limited: !text },{headers:{"cache-control":"no-store"}});
}
