import { recordAdviceSelection } from "@/lib/shared-advice/telemetry.server";
import { launchMoneyText } from "@/lib/campaign-platform/us-currency";
import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
import { AccessError, validCampaignId } from "@/lib/campaign-platform/access-model";
import { boundedJson, parseAssistantRequest } from "@/lib/campaign-platform/assistant-protocol";
import { portfolioAnswer } from "@/lib/campaign-platform/portfolio-answers";
import { progressAnswer } from "@/lib/campaign-platform/progress-answers";
import { chartAnswer, prospectContext } from "@/lib/campaign-platform/prospect-answers";
import { NextResponse } from "next/server";
import { getStore, currentSession } from "@/lib/campaign-platform/server";
import { retrieve, campaignContext, buildAssistantPrompt, fallbackAnswer } from "@/lib/campaign-platform/assistant";

import { complete } from "@/lib/campaign-platform/ai-complete";
import { retrieveWebsite } from "@/lib/campaign-platform/website-knowledge.server";
import { retrieveApprovedKnowledge } from "@/lib/campaign-platform/approved-knowledge.server";
import { admitAssistant } from "@/lib/campaign-platform/assistant-request.server";
import { CONTEXT_COOKIE, newReadNonce, requestCookie, requestReadNonce, signReadPlan, verifyReadPlan, type ReadBinding } from "@/lib/campaign-platform/assistant-context.server";
import { parseRecordQuery, executeRecordQuery, amendRecordQuery, describeRecordQuery, type RecordQueryPlan } from "@/lib/campaign-platform/record-query";
import { isCampaignDocumentQuestion } from "@/lib/campaign-platform/document-questions";
import { answerCampaignDocumentQuestion } from "@/lib/campaign-platform/document-questions.server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The AI call runs where a key already exists: OPENAI_API_KEY on this project if ever set, otherwise Catapult Engage
// (bearer PORTAL_WRITE_SECRET, same channel as the campaign store). No new secret is needed.

export async function POST(req: Request) {
  const s = await currentSession(); if (!s) return NextResponse.json({ error: "Sign in to Ask CAT" }, { status: 401 });
  if(!sameOriginJson(req))return NextResponse.json({error:"Same-origin JSON required"},{status:400});
  const b = parseAssistantRequest(await boundedJson(req).catch(() => null));
  if (!b) return NextResponse.json({ error: "Please send a question of up to 2,000 characters and a short chat history." }, { status: 400 });
  const release = admitAssistant(JSON.stringify([s.tenantId,s.email]));
  if (!release) return NextResponse.json({error:"CAT is handling several questions. Please wait a moment and try again."},{status:429,headers:{"cache-control":"no-store","retry-after":"60"}});
  try {
  const messages = b.messages;
  const question = messages[messages.length - 1].content;
  const now = new Date(); // One trusted clock for this request, never a browser-supplied date.
  // The campaign is always loaded through the caller's own session, never taken from the request body.
  const store = await getStore();
  const requested=b?.campaignId!==undefined;
  if(requested&&!validCampaignId(b?.campaignId))return NextResponse.json({error:"Invalid campaign reference."},{status:400});
  const ref=requested?{id:b!.campaignId as string,tenantId:typeof b?.ownerTenant==="string"?b.ownerTenant:s.tenantId}:undefined;
  let campaign=null;
  try{if(ref){campaign=await store.getCampaign(s,ref.id,ref.tenantId);if(!campaign)throw new AccessError("denied","Campaign access denied.");}}catch(e){return accessFailure(e);}
  // Loading the saved projection is awaited: access may have changed meanwhile.
  try{if(ref)await store.access(s,{op:"check",ref,operation:"service"});}catch(e){return accessFailure(e);}
  const nonce = requestReadNonce(req) ?? newReadNonce();
  const binding: ReadBinding = {session:requestCookie(req,"catapult_cp_session")??"",tenant:s.tenantId,campaign:ref?.id??"",owner:ref?.tenantId??s.tenantId,nonce};
  const reply = (answer:string, plan?:RecordQueryPlan, proposal?:RecordQueryPlan) => {
    const response = NextResponse.json({answer:launchMoneyText(answer),limited:false,
      ...(plan ? {contextToken:signReadPlan(plan,"context",binding,now.getTime())} : {}),
      ...(proposal ? {proposalToken:signReadPlan(proposal,"proposal",binding,now.getTime())} : {})},{headers:{"cache-control":"no-store"}});
    response.cookies.set(CONTEXT_COOKIE,nonce,{httpOnly:true,secure:true,sameSite:"strict",path:"/",maxAge:600});
    return response;
  };
  const fresh = parseRecordQuery(question,now);
  const prior = b.contextToken ? verifyReadPlan(b.contextToken,"context",binding,now.getTime()) : null;
  const amended = prior ? amendRecordQuery(prior,question) : null;
  let plan: RecordQueryPlan | null = null;
  if (b.proposalToken !== undefined) {
    if (question !== "Confirm") return reply("Please confirm the displayed filter or ask a new complete question.");
    plan = verifyReadPlan(b.proposalToken,"proposal",binding,now.getTime());
    if (!plan) return reply("That filter has expired or belongs to a different session. Please ask the full question again.");
  } else if (amended) {
    if (!signReadPlan(amended,"proposal",binding,now.getTime())) return reply("Please ask the full question again so I can apply that filter.");
    return reply(`Use this filter: ${describeRecordQuery(amended)}\n\nConfirm to read the current saved records, or cancel.`,prior!,amended);
  } else if (fresh && !("clarification" in fresh)) {
    plan = fresh;
  }
  if (plan) return reply(executeRecordQuery(campaign,plan),plan);
  if (isCampaignDocumentQuestion(question)) {
    if (!ref) return reply("Open a saved campaign first so I can read its supporting file.");
    const attachmentName = question.match(/"([^"\r\n]{1,240}\.(?:txt|md|pdf|docx|xlsx|csv|png|jpe?g))"/i)?.[1];
    try {
      const document = await answerCampaignDocumentQuestion(store,s,ref,{question,...(attachmentName ? {attachmentName} : {})});
      if (!await document.recheck()) return NextResponse.json({error:"I could not confirm the saved file and your campaign access. Please try again.",limited:true},{status:409,headers:{"cache-control":"no-store"}});
      return NextResponse.json({answer:launchMoneyText(document.answer),limited:document.limited},{headers:{"cache-control":"no-store"}});
    } catch(e) {return accessFailure(e);}
  }
  // Preserve complete existing chart questions before the progress owner's broad refinement guard.
  const exact = portfolioAnswer(campaign, question) ?? chartAnswer(campaign, [messages[messages.length - 1]]) ?? progressAnswer(campaign, question);
  if (exact !== null) return NextResponse.json({ answer: launchMoneyText(exact), limited: false },{headers:{"cache-control":"no-store"}});
  if (/^(?:confirm|only\b|instead\b|what about\b|and\b|with\b|list them\b|show them\b|who are (?:they|those)\b)/i.test(question.trim()))
    return reply("Please ask the full question, including the filters and year you want. I cannot safely carry that change forward.");
  if (fresh && "clarification" in fresh) return reply(fresh.clarification);
  const topics = retrieve(question);
  const knowledge = await retrieveApprovedKnowledge(question);
  const prompt = buildAssistantPrompt(topics, campaignContext(campaign), retrieveWebsite(question), prospectContext(campaign, question), knowledge.passages);
  try{if(ref)await store.access(s,{op:"check",ref,operation:"service"});}catch(e){return accessFailure(e);}
  if (prompt.knowledgeUsed.length) {
    if (!await knowledge.recheck())
      return NextResponse.json({ error: "I couldn’t confirm the information for that answer. Please try again.", limited: true }, { status: 503, headers: { "cache-control": "no-store" } });
    try{if(ref)await store.access(s,{op:"check",ref,operation:"service"});}catch(e){return accessFailure(e);}
  }
  let text: string | null = null;
  try { text = await complete(prompt.system, messages,s,ref); } catch { text = null; }
  try{if(ref)await store.access(s,{op:"check",ref,operation:"service"});}catch(e){return accessFailure(e);}
  if (prompt.knowledgeUsed.length && !await knowledge.recheck())
    return NextResponse.json({ error: "I couldn’t confirm the information for that answer. Please try again.", limited: true }, { status: 503, headers: { "cache-control": "no-store" } });
  try{if(ref)await store.access(s,{op:"check",ref,operation:"service"});}catch(e){return accessFailure(e);}
  const requestId = recordAdviceSelection("catapult-launch", {
    state: knowledge.state, revision: knowledge.revision, approvedCount: knowledge.approvedCount,
    used: prompt.knowledgeUsed.length, ai: !!text,
  });
  return NextResponse.json({ answer: launchMoneyText(text ?? fallbackAnswer(topics)), limited: !text },{headers:{"cache-control":"no-store","x-cat-advice-request-id":requestId}});
  } finally { release(); }
}
