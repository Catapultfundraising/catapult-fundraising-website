import "server-only";
import { createHash } from "node:crypto";
import { exactKeys, hexId, positiveEpoch, providerId, validPrepaidInterval } from "./subscription-types";
import type { SubscriptionApproval, SubscriptionRuntimeIdentity } from "./subscription-policy.server";
export const SUBSCRIPTION_SETTING = "LAUNCH_PREVIEW_SUBSCRIPTION_PACKAGE";
export const SUBSCRIPTION_COMMANDS = ["history","create","status","reconcile","cancel"] as const;
export const SUBSCRIPTION_EVENTS = ["checkout.session.completed","checkout.session.expired","invoice.paid","invoice.payment_failed",
  "customer.subscription.created","customer.subscription.updated","customer.subscription.deleted","charge.refunded","refund.updated",
  "charge.dispute.created","charge.dispute.updated","charge.dispute.closed"] as const;
export const WEBSITE_ORIGIN = "https://catapult-fundraising-website-git-campai-5c33c6-wwwcatapultfrcom.vercel.app";
export const BACKEND_ORIGIN = "https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app";
export function enumList(v:unknown, allowed:readonly string[]):v is string[]{
  return Array.isArray(v)&&v.length<=allowed.length&&new Set(v).size===v.length&&
    v.every(x=>typeof x==="string"&&allowed.includes(x));
}
export function validSubscriptionApproval(v:unknown):v is SubscriptionApproval {
  if(!exactKeys(v,["purpose","actor","ref","requestId","issuedAt","expiresAt","websiteRelease","backendRelease",
    "websiteOrigin","backendOrigin","account","prices","prepaidInterval","monthlyActivation","selection","commands","events"])||
    v.purpose!=="subscription-test"||!exactKeys(v.actor,["email","tenantId"])||!exactKeys(v.ref,["tenantId","id"])||
    typeof v.actor.email!=="string"||v.actor.email.length>254||v.actor.email!==v.actor.email.toLowerCase()||
    !/^[^\s@<>\x00-\x1f\x7f]+@[^\s@<>\x00-\x1f\x7f]+\.[^\s@<>\x00-\x1f\x7f]+$/.test(v.actor.email)||
    ![v.actor.tenantId,v.ref.tenantId].every(t=>typeof t==="string"&&/^[a-z0-9-]{2,64}$/.test(t))||
    typeof v.ref.id!=="string"||!/^[A-Za-z0-9_-]{1,64}$/.test(v.ref.id)||/^cp-(?:acl|services|screen)-/i.test(v.ref.id)||
    !hexId(v.requestId)||!providerId(v.account,"acct")||!positiveEpoch(v.issuedAt)||!positiveEpoch(v.expiresAt)||
    v.expiresAt<=v.issuedAt||v.expiresAt-v.issuedAt>600000||
    ![v.websiteRelease,v.backendRelease].every(s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s))||
    v.websiteOrigin!==WEBSITE_ORIGIN||v.backendOrigin!==BACKEND_ORIGIN||
    !exactKeys(v.prices,["standardMonthly","hostedMonthly","standardPrepaid12","hostedPrepaid12"])||
    !Object.values(v.prices).every(p=>providerId(p,"price"))||new Set(Object.values(v.prices)).size!==4||
    !exactKeys(v.selection,["plan","cadence"])||!["standard","hosted"].includes(v.selection.plan)||
    !["monthly","prepaid12"].includes(v.selection.cadence)||
    !enumList(v.commands,SUBSCRIPTION_COMMANDS)||!enumList(v.events,SUBSCRIPTION_EVENTS)||
    !v.commands.length&&!v.events.length||
    v.monthlyActivation!==null&&v.monthlyActivation!=="settled-provider-invoice"||
    v.prepaidInterval!==null&&!validPrepaidInterval(v.prepaidInterval))return false;
  return true;
}
export function canonical(v:unknown):string {
  if(v!==null&&typeof v==="object"&&!Array.isArray(v))return `{${Object.keys(v).sort().map(k=>`${JSON.stringify(k)}:${canonical((v as Record<string,unknown>)[k])}`).join(",")}}`;
  if(Array.isArray(v))return `[${v.map(canonical).join(",")}]`;
  return JSON.stringify(v);
}
export function sealEnvelope(kind:string,approval:unknown):string {
  return canonical({kind,approval,digest:createHash("sha256").update(canonical(approval)).digest("hex")});
}
export function openEnvelope(raw:unknown,kind:string):unknown {
  if(typeof raw!=="string"||!raw||Buffer.byteLength(raw)>8192)throw Error("invalid-authority");
  const x=JSON.parse(raw);
  if(!exactKeys(x,["kind","approval","digest"])||x.kind!==kind||!hexId(x.digest)||raw!==sealEnvelope(kind,x.approval))throw Error("invalid-authority");
  return x.approval;
}
export function runtimeMatches(a:Pick<SubscriptionApproval,"websiteRelease"|"backendRelease"|"websiteOrigin"|"backendOrigin">,
  side:"website"|"backend",r:SubscriptionRuntimeIdentity){
  return r.environment==="preview"&&r.branch===(side==="website"?"campaign-platform-slice":"feat/campaign-platform-store")&&
    r.release===a[side==="website"?"websiteRelease":"backendRelease"]&&r.origin===a[side==="website"?"websiteOrigin":"backendOrigin"];
}
export function runtimeIdentity():SubscriptionRuntimeIdentity{return {environment:process.env.VERCEL_ENV,branch:process.env.VERCEL_GIT_COMMIT_REF,
  release:process.env.VERCEL_GIT_COMMIT_SHA,origin:process.env.VERCEL_BRANCH_URL?`https://${process.env.VERCEL_BRANCH_URL}`:undefined};}
const KIND="catapult-launch-subscription-test-authority-v1";
/** Offline only. Supplied pins are never replaced with this process's identity. Digest is not a signature. */
export function sealSubscriptionApproval(v:unknown):string {
  if(!validSubscriptionApproval(v))throw Error("invalid-subscription-authority");
  return sealEnvelope(KIND,v);
}
export function readSubscriptionApproval(raw:unknown,side:"website"|"backend",runtime:SubscriptionRuntimeIdentity,now:number):SubscriptionApproval|null{
  try{const a=openEnvelope(raw,KIND);if(!validSubscriptionApproval(a)||!positiveEpoch(now)||now<a.issuedAt||now>=a.expiresAt||
    !runtimeMatches(a,side,runtime))return null;return structuredClone(a);}catch{return null;}
}
export function serverSubscriptionApproval(side:"website"|"backend"){
  return readSubscriptionApproval(process.env[SUBSCRIPTION_SETTING],side,runtimeIdentity(),Date.now());
}
