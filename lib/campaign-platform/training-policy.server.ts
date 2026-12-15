import "server-only";
import { createHash } from "node:crypto";
import { AccessError,validCampaignId,type Principal,type CampaignRef } from "./access-model";
import { trainingKeys as exact,trainingHex as hex,trainingId as id,trainingEpoch as epoch } from "./training-types";
import { validSqlTarget,type ScreeningSqlTarget } from "./screening-test-policy";
import { canonical,WEBSITE_ORIGIN,BACKEND_ORIGIN,runtimeMatches,type runtimeIdentity } from "./subscription-approval-package.server";
export type TrainingApproval={purpose:"training-test";actor:Principal;ref:CampaignRef;requestId:string;issuedAt:number;expiresAt:number;
 websiteRelease:string;backendRelease:string;websiteOrigin:string;backendOrigin:string;account:string;price:string;offer:"remote";
 target:ScreeningSqlTarget;commands:("history"|"create"|"status"|"reconcile")[];events:"checkout.session.completed"[]};
export type TrainingRuntime=ReturnType<typeof runtimeIdentity>;
export function validTrainingApproval(v:unknown):v is TrainingApproval{
 return exact(v,["purpose","actor","ref","requestId","issuedAt","expiresAt","websiteRelease","backendRelease","websiteOrigin","backendOrigin","account","price","offer","target","commands","events"])&&
 v.purpose==="training-test"&&exact(v.actor,["email","tenantId"])&&typeof v.actor.email==="string"&&v.actor.email.length<=254&&v.actor.email===v.actor.email.toLowerCase()&&/^[^\s@<>\x00-\x1f\x7f]+@[^\s@<>\x00-\x1f\x7f]+\.[^\s@<>\x00-\x1f\x7f]+$/.test(v.actor.email)&&
 exact(v.ref,["tenantId","id"])&&[v.actor.tenantId,v.ref.tenantId].every(t=>typeof t==="string"&&/^[a-z0-9-]{2,64}$/.test(t))&&validCampaignId(v.ref.id)&&
 hex(v.requestId)&&epoch(v.issuedAt)&&epoch(v.expiresAt)&&v.expiresAt>v.issuedAt&&v.expiresAt-v.issuedAt<=600000&&
 [v.websiteRelease,v.backendRelease].every(s=>typeof s==="string"&&/^[a-f0-9]{40}$/.test(s))&&v.websiteOrigin===WEBSITE_ORIGIN&&v.backendOrigin===BACKEND_ORIGIN&&
 id(v.account,"acct")&&id(v.price,"price")&&v.offer==="remote"&&validSqlTarget(v.target)&&Array.isArray(v.commands)&&v.commands.length<=4&&new Set(v.commands).size===v.commands.length&&
 v.commands.every((c:unknown)=>typeof c==="string"&&["history","create","status","reconcile"].includes(c))&&Array.isArray(v.events)&&v.events.length<=1&&v.events.every((e:unknown)=>e==="checkout.session.completed")&&(v.commands.length>0||v.events.length>0);
}
const kind="catapult-launch-training-test-approval-v1";
export function sealTrainingApproval(a:unknown){if(!validTrainingApproval(a))throw Error("invalid-training-approval");return canonical({kind,approval:a,digest:createHash("sha256").update(canonical(a)).digest("hex")});}
export function readTrainingApproval(raw:unknown):TrainingApproval|null{try{if(typeof raw!=="string"||Buffer.byteLength(raw)>8192)return null;const x=JSON.parse(raw);return exact(x,["kind","approval","digest"])&&x.kind===kind&&validTrainingApproval(x.approval)&&raw===sealTrainingApproval(x.approval)?structuredClone(x.approval):null;}catch{return null;}}
export function reviewedTrainingApproval(){return readTrainingApproval(process.env.LAUNCH_PREVIEW_TRAINING_PACKAGE);}
export function trainingGate(a:TrainingApproval|null,side:"website"|"backend",actor:Principal,ref:CampaignRef,r:TrainingRuntime,now:number):asserts a is TrainingApproval{
 if(!validTrainingApproval(a)||!epoch(now)||now<a.issuedAt||now>=a.expiresAt||!actor||!ref||actor.email!==a.actor.email||actor.tenantId!==a.actor.tenantId||ref.id!==a.ref.id||ref.tenantId!==a.ref.tenantId||!runtimeMatches(a,side,r))throw new AccessError("unavailable","Training TEST purchase is unavailable. Preserve any earlier request for reconciliation.");
}
export type TrainingCommand={op:"history";ref:CampaignRef}|{op:"create";ref:CampaignRef;id:string;offer:"remote";confirmed:true}|{op:"status"|"reconcile";ref:CampaignRef;id:string};
export function trainingCommand(a:TrainingApproval,c:unknown):asserts c is TrainingCommand{
 if(!c||typeof c!=="object")throw new AccessError("invalid","Invalid training request.");const v=c as TrainingCommand;
 if(!a.commands.includes(v.op)||!exact(v,v.op==="history"?["op","ref"]:v.op==="create"?["op","ref","id","offer","confirmed"]:["op","ref","id"])||!exact(v.ref,["tenantId","id"])||
 v.op!=="history"&&v.id!==a.requestId||v.op==="create"&&(v.offer!=="remote"||v.confirmed!==true))throw new AccessError("denied","This exact training command is not approved. In-person training requires an accepted travel quote and is NOT CHARGED.");
}
