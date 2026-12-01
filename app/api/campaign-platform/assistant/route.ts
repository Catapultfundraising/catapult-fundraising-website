import { launchMoneyText } from "@/lib/campaign-platform/us-currency";
import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
import { AccessError, validCampaignId, type CampaignRef } from "@/lib/campaign-platform/access-model";
import type { Session } from "@/lib/campaign-platform/store";
import { chartAnswer, prospectContext } from "@/lib/campaign-platform/prospect-answers";
import { NextResponse } from "next/server";
import { getStore, currentSession } from "@/lib/campaign-platform/server";
import { retrieve, campaignContext, buildAssistantPrompt, fallbackAnswer, cleanHistory, type ChatMsg } from "@/lib/campaign-platform/assistant";

import { complete } from "@/lib/campaign-platform/ai-complete";
import { retrieveWebsite } from "@/lib/campaign-platform/website-knowledge.server";
import { retrieveApprovedKnowledge } from "@/lib/campaign-platform/approved-knowledge.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The AI call runs where a key already exists: OPENAI_API_KEY on this project if ever set, otherwise Catapult Engage
// (bearer PORTAL_WRITE_SECRET, same channel as the campaign store). No new secret is needed.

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
  if (exact !== null) return NextResponse.json({ answer: launchMoneyText(exact), limited: false },{headers:{"cache-control":"no-store"}});
  const topics = retrieve(question);
  const knowledge = await retrieveApprovedKnowledge(question);
  const prompt = buildAssistantPrompt(topics, campaignContext(campaign), retrieveWebsite(question), prospectContext(campaign, question), knowledge.passages);
  try{if(ref)await store.access(s,{op:"check",ref});}catch(e){return accessFailure(e);}
  let text: string | null = null;
  try { text = await complete(prompt.system, messages,s,ref); } catch { text = null; }
  try{if(ref)await store.access(s,{op:"check",ref});}catch(e){return accessFailure(e);}
  if (prompt.knowledgeUsed.length && !await knowledge.recheck())
    return NextResponse.json({ error: "Reviewed guidance changed or could not be confirmed. Please try again.", limited: true }, { status: 503, headers: { "cache-control": "no-store" } });
  // Internal trace only (server log): which guidance topics were used. Never returned to the subscriber.
  console.log(JSON.stringify({ cpAssistant: { tenant: s.tenantId, topics: topics.map((t) => t.topic), website: prompt.websiteUsed.map((c) => ({ id: c.id, url: c.url })), approvedKnowledge: { state: knowledge.state, revision: knowledge.revision, eligible: knowledge.approvedCount, used: prompt.knowledgeUsed.map(c => c.id) }, ai: !!text } }));
  return NextResponse.json({ answer: launchMoneyText(text ?? fallbackAnswer(topics)), limited: !text },{headers:{"cache-control":"no-store"}});
}
