import { LAUNCH_OFFER } from "./sales-catalog";
export const TRAINING_CENTS=LAUNCH_OFFER.training.remote*100;
export type TrainingSnapshot={session:string;payment:string;charge:string;status:"paid"|"reconciliation"};
export type TrainingRow={id:string;key:string;by:string;at:number;account:string;price:string;amountCents:number;
 state:"creating"|"open"|"unconfirmed";session:string|null;url:string|null;
 receipts:{at:number;event:null|{id:string;digest:string};snapshot:TrainingSnapshot}[]};
export type TrainingHistory={kind:"launch-training-test-v1";version:1;rows:TrainingRow[]};
export const trainingKeys=(v:unknown,k:string[]):v is Record<string,any>=>!!v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join("|")===k.slice().sort().join("|");
export const trainingHex=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
export const trainingId=(v:unknown,p:string):v is string=>typeof v==="string"&&new RegExp(`^${p}_[A-Za-z0-9]{1,96}$`).test(v);
export const trainingEpoch=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0&&v<=8640000000000000;
export function validTrainingHistory(v:unknown):v is TrainingHistory{
 if(!trainingKeys(v,["kind","version","rows"])||v.kind!=="launch-training-test-v1"||v.version!==1||!Array.isArray(v.rows)||v.rows.length>100)return false;
 const ids=new Set(),keys=new Set(),sessions=new Set(),events=new Map<string,string>();
 return v.rows.every((r:TrainingRow)=>{
  if(!trainingKeys(r,["id","key","by","at","account","price","amountCents","state","session","url","receipts"])||!trainingHex(r.id)||ids.has(r.id)||!trainingHex(r.key)||keys.has(r.key)||
   typeof r.by!=="string"||r.by.length>254||!/^\S+@\S+\.\S+$/.test(r.by)||!trainingEpoch(r.at)||!trainingId(r.account,"acct")||!trainingId(r.price,"price")||r.amountCents!==TRAINING_CENTS||
   !["creating","open","unconfirmed"].includes(r.state)||!Array.isArray(r.receipts)||r.receipts.length>1000)return false;
  if(r.state==="open"){
   if(!trainingId(r.session,"cs_test")||sessions.has(r.session)||typeof r.url!=="string"||r.url.length>2048)return false;
   try{const u=new URL(r.url);if(u.origin!=="https://checkout.stripe.com"||u.username||u.password)return false;}catch{return false;}
  }else if(r.session!==null||r.url!==null||r.receipts.length)return false;
  let time=r.at;
  for(const receipt of r.receipts){const s=receipt.snapshot,e=receipt.event;
   if(!trainingKeys(receipt,["at","event","snapshot"])||!trainingEpoch(receipt.at)||receipt.at<time||!trainingKeys(s,["session","payment","charge","status"])||
    s.session!==r.session||!trainingId(s.payment,"pi")||!trainingId(s.charge,"ch")||!["paid","reconciliation"].includes(s.status)||
    e!==null&&(!trainingKeys(e,["id","digest"])||!trainingId(e.id,"evt")||!trainingHex(e.digest)||events.has(e.id)))return false;
   if(e)events.set(e.id,e.digest);time=receipt.at;
  }
  ids.add(r.id);keys.add(r.key);if(r.session)sessions.add(r.session);return true;
 });
}
export function trainingView(r:TrainingRow){
 const paid=r.receipts.length>0&&r.receipts.every(x=>x.snapshot.status==="paid");
 return {id:r.id,state:r.state,url:r.state==="open"?r.url:null,amountCents:r.amountCents,mode:"test" as const,
  purchase:paid?"paid-test-purchase" as const:r.receipts.length?"reconciliation" as const:"not-confirmed" as const,
  handoff:paid?{status:"ready-for-operator-review" as const,training:"Making the Ask and What to Say When",delivery:"NOT SCHEDULED OR DELIVERED" as const}:null};
}
