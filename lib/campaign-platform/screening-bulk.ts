// Shared durable bulk policy. No provider, browser counter, billing or scheduler.
import { createHash } from "node:crypto";
export const SCREENING_INCLUDED=2000;
export const SCREENING_EXCESS_CENTS=40;
export type ScreeningAllocation={at:number;kind:"included"|"excess";unitCents:0|40;
  approval:null|{id:string;batchId:string;digest:string;by:string;at:number;quantity:number;totalCents:number}};
export type ScreeningBatch={id:string;createdAt:number;createdBy:string;state:"paused"|"running";startedBy:null|{email:string;tenantId:string};
  items:{cptid:number;recordKey:string;requestId:string|null;held:null|"excluded"|"missing-identity"|"repeat-held"}[];
  consent:null|{id:string;digest:string;by:string;at:number;quantity:number;unitCents:40;totalCents:number;requestIds:string[]}};
type Request={id:string;cptid:number;recordKey:string;inputDigest:string;previousDs:string;submittedAt:number|null;
  status:string;result:unknown;acceptedAt?:number;allocation?:ScreeningAllocation};
export const bulkDigest=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
export function screeningUsage(requests:Request[]){
 const used=requests.filter(r=>r.submittedAt!==null),accepted=used.filter(r=>r.acceptedAt!==undefined||r.result!==null);
 return {included:SCREENING_INCLUDED,unitCents:SCREENING_EXCESS_CENTS,reserved:used.length,accepted:accepted.length,
   pendingReconciliation:used.length-accepted.length,excessReserved:Math.max(0,used.length-SCREENING_INCLUDED)};
}
export function screeningQuote(requests:Request[],batch:ScreeningBatch,sourceDigest:string){
 const usage=screeningUsage(requests);
 const queued=batch.items.flatMap(i=>{
  const r=requests.find(r=>r.id===i.requestId);
  return r&&r.submittedAt===null&&r.status==="queued"?[r]:[];
 });
 const quantity=Math.max(0,usage.reserved+queued.length-SCREENING_INCLUDED)-usage.excessReserved;
 return {digest:bulkDigest([batch.id,sourceDigest,SCREENING_INCLUDED,SCREENING_EXCESS_CENTS,
   requests.filter(r=>r.submittedAt!==null).map(r=>[r.id,r.cptid,r.recordKey]).sort(),
   queued.map(r=>[r.id,r.cptid,r.recordKey,r.inputDigest,r.previousDs])]),
   newProspects:queued.length,quantity,unitCents:SCREENING_EXCESS_CENTS,totalCents:quantity*SCREENING_EXCESS_CENTS};
}
/** Shape validation is deliberately exact. Legacy registries omit these fields;
 * malformed present metadata is never treated as an empty/reset allowance. */
export function validBulkMetadata(batch:unknown,requests:Request[]):boolean{
 const obj=(x:unknown):x is Record<string,any>=>!!x&&typeof x==="object"&&!Array.isArray(x);
 const exact=(v:object,k:string[])=>Object.keys(v).sort().join("|")===k.slice().sort().join("|");
 const id=(x:unknown)=>typeof x==="string"&&/^[0-9a-f]{20}$/.test(x);
 const digest=(x:unknown)=>typeof x==="string"&&/^[0-9a-f]{64}$/.test(x);
 const pos=(x:unknown)=>Number.isSafeInteger(x)&&Number(x)>0;
 const email=(x:unknown)=>typeof x==="string"&&x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
 const approval=(a:any)=>obj(a)&&exact(a,["id","batchId","digest","by","at","quantity","totalCents"])&&id(a.id)&&id(a.batchId)&&digest(a.digest)&&email(a.by)&&pos(a.at)&&pos(a.quantity)&&a.quantity<=5000&&a.totalCents===a.quantity*SCREENING_EXCESS_CENTS;
 const people=new Set<number>(),keys=new Set<string>(),approvals=new Map<string,{raw:string;count:number;limit:number}>();
 for(const r of requests){
  if(r.acceptedAt!==undefined&&(!pos(r.acceptedAt)||r.submittedAt===null))return false;
  if(r.allocation!==undefined){
   const a=r.allocation;
   if(!obj(a)||!exact(a,["at","kind","unitCents","approval"])||!pos(a.at)||r.submittedAt===null||
    !(a.kind==="included"&&a.unitCents===0&&a.approval===null||a.kind==="excess"&&a.unitCents===40&&approval(a.approval)))return false;
   if(a.approval){
    const prior=approvals.get(a.approval.id),raw=JSON.stringify(a.approval);
    if(prior&&prior.raw!==raw)return false;
    approvals.set(a.approval.id,{raw,count:(prior?.count??0)+1,limit:a.approval.quantity});
   }
  }
  // Previously submitted stable identities can never obtain a second place.
  if(r.submittedAt!==null){if(people.has(r.cptid)||keys.has(r.recordKey))return false;people.add(r.cptid);keys.add(r.recordKey);}
 }
 if(Array.from(approvals.values()).some(a=>a.count>a.limit))return false;
 if(batch===undefined)return true;
 if(!obj(batch)||!exact(batch,["id","createdAt","createdBy","state","startedBy","items","consent"])||
   !id(batch.id)||!pos(batch.createdAt)||!email(batch.createdBy)||!["paused","running"].includes(batch.state)||
   !(batch.startedBy===null||obj(batch.startedBy)&&exact(batch.startedBy,["email","tenantId"])&&email(batch.startedBy.email)&&typeof batch.startedBy.tenantId==="string"&&/^[a-z0-9-]{2,64}$/.test(batch.startedBy.tenantId))||
   batch.state==="running"&&batch.startedBy===null||!Array.isArray(batch.items)||batch.items.length>5000)return false;
 const seen=new Set<number>(),refs=new Set<string>(),sourceKeys=new Set<string>();
 for(const i of batch.items){
  if(!obj(i)||!exact(i,["cptid","recordKey","requestId","held"])||!Number.isSafeInteger(i.cptid)||i.cptid<100001||seen.has(i.cptid)||
   typeof i.recordKey!=="string"||!i.recordKey||i.recordKey.length>512||sourceKeys.has(i.recordKey))return false;
  seen.add(i.cptid);sourceKeys.add(i.recordKey);
  if(i.held===null){
   if(!id(i.requestId)||refs.has(i.requestId)||!requests.some(r=>r.id===i.requestId&&r.cptid===i.cptid&&r.recordKey===i.recordKey))return false;
   refs.add(i.requestId);
  }else if(!["excluded","missing-identity","repeat-held"].includes(i.held)||i.requestId!==null)return false;
 }
 const c=batch.consent;
 if(c!==null&&(!obj(c)||!exact(c,["id","digest","by","at","quantity","unitCents","totalCents","requestIds"])||!id(c.id)||!digest(c.digest)||!email(c.by)||!pos(c.at)||
   !pos(c.quantity)||c.quantity>5000||c.unitCents!==40||c.totalCents!==c.quantity*40||!Array.isArray(c.requestIds)||new Set(c.requestIds).size!==c.requestIds.length||
   c.requestIds.length>5000||c.requestIds.some((s:unknown)=>typeof s!=="string"||!refs.has(s))))return false;
 return true;
}
