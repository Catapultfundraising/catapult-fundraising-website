import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { isJagCookieValid, JAG_DATA_COOKIE } from "@/lib/jag-data-auth";
import { isCsnfCookieValid, CSNF_DATA_COOKIE } from "@/lib/csnf-data-auth";
import { isPvasCookieValid, PVAS_DATA_COOKIE } from "@/lib/pvas-data-auth";
import { isWcbhcCookieValid, WCBHC_DATA_COOKIE } from "@/lib/wcbhc-data-auth";
import { isBaqCookieValid, BAQ_DATA_COOKIE } from "@/lib/baq-data-auth";
import { isImasCookieValid, IMAS_DATA_COOKIE } from "@/lib/imas-data-auth";
import { isResearchAuthed } from "@/lib/research-auth";
import type { PortalClient } from "@/lib/portal-v2/clients";
import { parsePlan } from "./semantic";
import { isCarriedPlan, type CarriedPlan } from "./followup";

export const CAT_NONCE_COOKIE = "__Secure-catapult_cat_context";
export const MAX_CAT_TOKEN = 6000;
export const CAT_CONTEXT_TTL = 10*60_000, CAT_PROPOSAL_TTL = 5*60_000;
const MAX_PAYLOAD = 4096, DOMAIN = "catapult/employee-cat-followup/v1\n";
type Purpose = "intent-context" | "read-proposal";
type Payload = { v:1; purpose:Purpose; issuedAt:number; expiresAt:number; client:PortalClient; recordId:number|null; binding:string; plan:CarriedPlan };
export type CatBinding = { client:PortalClient; recordId?:number; proof:string; nonce:string };
const cookies = { jag:JAG_DATA_COOKIE,csnf:CSNF_DATA_COOKIE,pvas:PVAS_DATA_COOKIE,wcbhc:WCBHC_DATA_COOKIE,baq:BAQ_DATA_COOKIE,imas:IMAS_DATA_COOKIE };
const validators = { jag:isJagCookieValid,csnf:isCsnfCookieValid,pvas:isPvasCookieValid,wcbhc:isWcbhcCookieValid,baq:isBaqCookieValid,imas:isImasCookieValid };
const secret = () => process.env.PORTAL_WRITE_SECRET || "";
const hmac = (domain:string,value:string) => createHmac("sha256",secret()).update(DOMAIN+domain+"\n"+value).digest();
const eq = (a:Buffer,b:Buffer) => a.length===b.length&&timingSafeEqual(a,b);
const validNonce = (v:string|undefined):v is string => !!v&&/^[A-Za-z0-9_-]{43}$/.test(v)&&Buffer.from(v,"base64url").length===32&&Buffer.from(v,"base64url").toString("base64url")===v;
export const newCatNonce = () => randomBytes(32).toString("base64url");
export function requestCatNonce(req:NextRequest) { const n=req.cookies.get(CAT_NONCE_COOKIE)?.value;return validNonce(n)?n:null; }
/** Identify ONLY proof branches the current auth owners actually recognize.
 * This is not authorization: the route still calls its original validator twice.
 * Shared credential proofs are not individual employee identities. */
export async function catAuthProof(req:NextRequest,client:PortalClient):Promise<string|null>{
  const authorization=req.headers.get("authorization"),cron=process.env.CRON_SECRET;
  let proof: string[] | null=null;
  if(cron&&authorization===`Bearer ${cron}`)proof=["cron-bearer",authorization];
  const clientCookie=req.cookies.get(cookies[client])?.value;
  if(!proof&&clientCookie&&await validators[client](clientCookie))proof=["dashboard-cookie",clientCookie];
  const key=req.headers.get("x-research-key");
  if(!proof&&key&&await isResearchAuthed(new NextRequest(req.url,{headers:{"x-research-key":key}})))proof=["research-key",key];
  const research=req.cookies.get("catapult_research_auth")?.value;
  if(!proof&&research&&await isResearchAuthed(new NextRequest(req.url,{headers:{cookie:`catapult_research_auth=${encodeURIComponent(research)}`}})))proof=["research-cookie",research];
  return proof&&secret()?hmac("auth-proof",JSON.stringify(proof)).toString("hex"):null;
}
const bindingHash = (b:CatBinding) => hmac("browser-binding",JSON.stringify([b.client,b.recordId??null,b.proof,b.nonce])).toString("hex");
export function signCatIntent(purpose:Purpose,plan:CarriedPlan,b:CatBinding,now=Date.now()):{token:string;expiresAt:number}|null{
  if(!secret()||!validNonce(b.nonce)||!/^[a-f0-9]{64}$/.test(b.proof)||!Number.isSafeInteger(now)||now<0)return null;
  const valid=parsePlan(JSON.stringify(plan));
  if(!isCarriedPlan(valid)||("scope" in valid && valid.scope==="selected")&&!b.recordId||valid.operation==="periodGiving"&&valid.period.year===null)return null;
  const expiresAt=now+(purpose==="intent-context"?CAT_CONTEXT_TTL:CAT_PROPOSAL_TTL);
  const payload:Payload={v:1,purpose,issuedAt:now,expiresAt,client:b.client,recordId:b.recordId??null,binding:bindingHash(b),plan:valid};
  const raw=JSON.stringify(payload);
  if(Buffer.byteLength(raw,"utf8")>MAX_PAYLOAD)return null;
  const encoded=Buffer.from(raw,"utf8").toString("base64url");
  const token=encoded+"."+hmac("signature",encoded).toString("base64url");
  return token.length<=MAX_CAT_TOKEN?{token,expiresAt}:null;
}
export function verifyCatIntent(token:string,purpose:Purpose,b:CatBinding,now=Date.now()):CarriedPlan|null{
  if(!secret()||!validNonce(b.nonce)||!/^[a-f0-9]{64}$/.test(b.proof)||typeof token!=="string"||token.length>MAX_CAT_TOKEN||!Number.isSafeInteger(now)||now<0)return null;
  const parts=token.split(".");
  if(parts.length!==2||!parts.every(s=>/^[A-Za-z0-9_-]+$/.test(s)))return null;
  const raw=Buffer.from(parts[0],"base64url"),sig=Buffer.from(parts[1],"base64url");
  if(raw.length>MAX_PAYLOAD||raw.toString("base64url")!==parts[0]||sig.length!==32||sig.toString("base64url")!==parts[1]||!eq(sig,hmac("signature",parts[0])))return null;
  let p:unknown;
  try{p=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw));}catch{return null;}
  if(!p||typeof p!=="object"||Array.isArray(p))return null;
  const v=p as Record<string,unknown>,keys=["v","purpose","issuedAt","expiresAt","client","recordId","binding","plan"];
  if(Object.keys(v).length!==keys.length||!keys.every(k=>k in v)||v.v!==1||v.purpose!==purpose||v.client!==b.client||v.recordId!==(b.recordId??null)||
    typeof v.binding!=="string"||!eq(Buffer.from(v.binding),Buffer.from(bindingHash(b)))||
    typeof v.issuedAt!=="number"||!Number.isSafeInteger(v.issuedAt)||typeof v.expiresAt!=="number"||!Number.isSafeInteger(v.expiresAt)||
    v.issuedAt>now||v.expiresAt<=now||v.expiresAt<=v.issuedAt||v.expiresAt-v.issuedAt>(purpose==="intent-context"?CAT_CONTEXT_TTL:CAT_PROPOSAL_TTL))return null;
  const plan=parsePlan(JSON.stringify(v.plan));
  return isCarriedPlan(plan)&&!(("scope" in plan && plan.scope==="selected")&&!b.recordId)&&!(plan.operation==="periodGiving"&&plan.period.year===null)?plan:null;
}
