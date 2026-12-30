import "server-only";
import { campaignDonorClarification } from "./campaign-giving";
import { identicalPlan } from "./semantic";
import { recordAdviceSelection } from "../shared-advice/telemetry.server";
import { NextRequest, NextResponse } from "next/server";
import type { PortalClient } from "@/lib/portal-v2/clients";
import { boundedJson, parseAssistantRequest, type AssistantRequest, type CatRequest } from "./protocol";
import { answerDashboardQuestion, executeDashboardPlan, type ServerAnswer } from "./service.server";
import { amendCarriedPlan, isAmendmentText, isStandaloneQuestion, reviewCarriedPlan } from "./followup";
import { CAT_NONCE_COOKIE, catAuthProof, newCatNonce, requestCatNonce, signCatIntent, verifyCatIntent, type CatBinding } from "./followup.server";

export function dashboardAssistantRoute(
  client: PortalClient,
  authenticated: (req: NextRequest) => Promise<boolean>,
  answer: (client: PortalClient, body: AssistantRequest) => Promise<ServerAnswer> = answerDashboardQuestion,
) {
  const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  const stale=()=>json({error:"This saved CAT query expired or no longer matches this dashboard session or selected record. Choose New question and restate it.",clearContext:true},409);
  return { POST: async (req: NextRequest) => {
    if (!await authenticated(req)) return json({ error: "Sign in to this dashboard to Ask CAT." }, 401);
    if (req.headers.get("origin") !== new URL(req.url).origin ||
      req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return json({ error: "Same-origin JSON required." }, 400);
    let body: CatRequest | null;
    try { body = parseAssistantRequest(await boundedJson(req)); } catch { return json({ error: "Send a question of at most 2,000 characters and a short chat history." }, 400); }
    if (!body) return json({ error: "Invalid CAT question. Clear chat and try again." }, 400);
    try {
      const proof=await catAuthProof(req,client),oldNonce=requestCatNonce(req),nonce=oldNonce??newCatNonce();
      const binding:CatBinding|null=proof?{client,recordId:body.recordId,proof,nonce}:null;
      let reply:ServerAnswer;
      let proposal:{token:string;review:string;expiresAt:number}|undefined;
      let contextToken:string|null=null;
      let carryUnavailable=false;
      if("action" in body){
        if(!binding||!oldNonce)return stale();
        const plan=verifyCatIntent(body.proposalToken,"read-proposal",binding);
        if(!plan)return stale();
        // Exact signed executable plan; no user-history interpretation or provider.
        reply=await executeDashboardPlan(client,plan,body.recordId);
      } else if(body.contextToken){
        if(!binding||!oldNonce)return stale();
        const base=verifyCatIntent(body.contextToken,"intent-context",binding);
        if(!base)return stale();
        const latest=body.messages[body.messages.length-1].content;
        const amended=amendCarriedPlan(base,latest);
        if("plan" in amended){
          const review=reviewCarriedPlan(client,amended.plan,body.recordId);
          const signed=review?signCatIntent("read-proposal",amended.plan,binding):null;
          if(!review||!signed)return json({answer:"This complete query is too large for a quick follow-up review. Choose New question; no filters were truncated and no data query ran.",limited:false,contextToken:null});
          proposal={...signed,review};
          contextToken=body.contextToken;
          reply={answer:`${amended.change} Review every carried condition below, then Confirm, Edit or Cancel. No dashboard data query has run for this follow-up.`,limited:false};
        }else{
          // Preserve independent feature/fundraising help in Follow-up mode.
          // Invalid comparator/extra-clause/literal commands refuse deterministically.
          if(isStandaloneQuestion(latest)) reply=await answer(client,{messages:[{role:"user",content:latest}],...(body.recordId?{recordId:body.recordId}:{})});
          else if(/^(?:how\b(?!\s*many)|where\b|what\s+(?:should|are\s+(?:best|good))\b|help\b)/i.test(latest))
            reply=await answerDashboardQuestion(client,body,50_000,new Date(),true);
          else reply={answer:`Please clarify: ${amended.clarify}`,limited:false};
        }
      } else {
        const latest=body.messages[body.messages.length-1].content;
        if(isAmendmentText(latest))reply={answer:"There is no current verified query to refine. Choose New question and state the complete fields, period and filters.",limited:false};
        else reply=await answer(client,body);
      }
      if (!await authenticated(req) || proof!==null&&await catAuthProof(req,client)!==proof)
        return json({ error: "Dashboard access expired or changed. Reload and sign in." }, 401);
      if(reply.sourceFence&&!await reply.sourceFence())return json({answer:"The document source changed before the response could be returned. The draft was discarded; ask again.",limited:false,contextToken:null});
      if(reply.adviceFence){
        if(!await reply.adviceFence())return json({error:"I couldn’t confirm the information for that answer. Please try again."},503);
        // Authority validation is awaited IO; access may expire during that read.
        if(!await authenticated(req)||proof!==null&&await catAuthProof(req,client)!==proof)
          return json({error:"Dashboard access expired or changed. Reload and sign in."},401);
      }
      if(reply.clarificationPlan){
        // Only the complete original question can authorize OFFERING this new
        // human-reviewed scope. It is not verified intent and reads no data.
        const eligible="action" in body?null:campaignDonorClarification(body.messages[body.messages.length-1].content);
        const review=eligible&&identicalPlan(eligible,reply.clarificationPlan)?reviewCarriedPlan(client,eligible,body.recordId):null;
        const signed=binding&&review&&eligible?signCatIntent("read-proposal",eligible,binding):null;
        if(!signed||!review)return json({answer:"I could not prepare a secure clarification review. Choose New question and state the complete campaign donor question. No dashboard data query ran.",limited:false,contextToken:null});
        proposal={...signed,review};
        contextToken=null;
      }
      if(reply.verifiedIntent){contextToken=binding?signCatIntent("intent-context",reply.verifiedIntent,binding)?.token??null:null;carryUnavailable=!contextToken;}
      const response=json({answer:reply.answer,limited:reply.limited,contextToken,...(proposal?{proposal}:{}),...(carryUnavailable?{carryUnavailable:true}:{}),...(reply.sources?{sources:reply.sources}:{})});
      if(reply.adviceTrace)response.headers.set("x-cat-advice-request-id",recordAdviceSelection("employee-dashboards",reply.adviceTrace));
      if((contextToken||proposal)&&!oldNonce)response.cookies.set(CAT_NONCE_COOKIE,nonce,{httpOnly:true,secure:true,sameSite:"strict",path:`/api/${client}-data-assistant`,maxAge:30*60});
      return response;
    } catch {
      return json({ error: "The current complete dashboard view is unavailable. Reload the dashboard and try again. CAT has not changed anything." }, 503);
    }
  } };
}
