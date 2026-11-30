// Durable protocol only. No provider, environment, scheduler or paid side effects.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { AccessError, CampaignAccess, parseAccess, type AccessPort, type CampaignRef, type Principal } from "./access-model";
import { screeningSource, type ScreeningInput } from "./screening-source";
export type IdentityEvidence = {section:string;name:string;address:string;city:string;state:string;quality:string};
export type ScreeningResult = {source:"donorsearch";identityReview:"required";capacityHorizonYears:5;
  estimatedCapacity:number|null;rating:string;hasDetailedRecords:boolean;identityEvidence:IdentityEvidence[]};
type Status="queued"|"submitting"|"recovery-required"|"review-required"|"accepted"|"rejected"|"stale";
type Claim={hash:string;until:number;mode:"submit"|"recover";actor:string};
export type ScreeningManifest={id:string;cptid:number;recordKey:string;input:ScreeningInput;inputDigest:string;identity:string;previousDs:string;
  createdBy:string;createdAt:number;status:Status;submittedAt:number|null;claim:Claim|null;result:ScreeningResult|null;
  review:null|{by:string;at:number;decision:"accept"|"reject";reason:string};failure:null|"ambiguous"|"missing-stored"|"source-changed"};
type Registry={kind:"launch-screening-v1";version:1;tenantId:string;campaignId:string;revision:number;requests:ScreeningManifest[]};
export type ScreeningCommand={op:string;ref:CampaignRef;cptid?:number;id?:string;mode?:"submit"|"recover";token?:string;
  outcome?:"result"|"ambiguous"|"missing-stored";result?:ScreeningResult;decision?:"accept"|"reject";reason?:string;confirmed?:boolean};
const hash=(s:string)=>createHash("sha256").update(s).digest("hex");
export const screeningId=(id:string)=>"cp-screen-"+hash(id).slice(0,48);
const fail=(code:ConstructorParameters<typeof AccessError>[0],message:string):never=>{throw new AccessError(code,message);};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const exact=(v:object,keys:string[])=>Object.keys(v).sort().join("|")===keys.slice().sort().join("|");
const str=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
const epoch=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>0;
const hex=(v:unknown,n:number):v is string=>typeof v==="string"&&new RegExp(`^[0-9a-f]{${n}}$`).test(v);
export function validScreeningResult(v:unknown):v is ScreeningResult {
  if(!obj(v)||!exact(v,["source","identityReview","capacityHorizonYears","estimatedCapacity","rating","hasDetailedRecords","identityEvidence"])||
    v.source!=="donorsearch"||v.identityReview!=="required"||v.capacityHorizonYears!==5||
    !(v.estimatedCapacity===null||typeof v.estimatedCapacity==="number"&&Number.isFinite(v.estimatedCapacity)&&v.estimatedCapacity>=0&&v.estimatedCapacity<=Number.MAX_SAFE_INTEGER)||
    !str(v.rating,40)||typeof v.hasDetailedRecords!=="boolean"||!Array.isArray(v.identityEvidence)||v.identityEvidence.length>25)return false;
  return v.identityEvidence.every(e=>obj(e)&&exact(e,["section","name","address","city","state","quality"])&&
    ["section","name","address","city","state","quality"].every(k=>str(e[k],300))&&!!e.name);
}
function parse(raw:string|null,ref:CampaignRef):Registry {
  if(raw===null)return {kind:"launch-screening-v1",version:1,tenantId:ref.tenantId,campaignId:ref.id,revision:0,requests:[]};
  try{
    if(raw.length>6_000_000)throw 0;
    const s=JSON.parse(raw) as Registry;
    if(!s||!exact(s,["kind","version","tenantId","campaignId","revision","requests"])||s.kind!=="launch-screening-v1"||s.version!==1||
      s.tenantId!==ref.tenantId||s.campaignId!==ref.id||!Number.isSafeInteger(s.revision)||s.revision<0||!Array.isArray(s.requests)||s.requests.length>5000)throw 0;
    const ids=new Set<string>();
    for(const r of s.requests){
      if(!r||!exact(r,["id","cptid","recordKey","input","inputDigest","identity","previousDs","createdBy","createdAt","status","submittedAt","claim","result","review","failure"])||
        !hex(r.id,20)||ids.has(r.id)||!Number.isSafeInteger(r.cptid)||r.cptid<100001||!str(r.recordKey,512)||!r.recordKey||
        !str(r.createdBy,254)||!epoch(r.createdAt)||!str(r.identity,4000)||!str(r.previousDs,16000)||!hex(r.inputDigest,64)||r.inputDigest!==hash(r.identity)||
        !["queued","submitting","recovery-required","review-required","accepted","rejected","stale"].includes(r.status)||
        !(r.submittedAt===null||epoch(r.submittedAt))||!(r.result===null||validScreeningResult(r.result))||
        ![null,"ambiguous","missing-stored","source-changed"].includes(r.failure))throw 0;
      if(!obj(r.input)||!str(r.input.firstName,35)||!r.input.firstName||!str(r.input.lastName,35)||!r.input.lastName||
        !str(r.input.homeState,2)||!/^[A-Z]{2}$/.test(r.input.homeState)||
        Object.keys(r.input).some(k=>!["firstName","lastName","homeState","middleName","homeStreetAddress","homeCity","homeZip"].includes(k))||
        Object.values(r.input).some(v=>!str(v,60)))throw 0;
      // Canonical identity contains precisely this immutable input, never a claimed digest alone.
      const identity=JSON.parse(r.identity);
      if(!Array.isArray(identity)||identity.length!==5||identity[0]!==r.cptid||identity[1]!==r.recordKey||
        JSON.stringify(identity[4])!==JSON.stringify(r.input))throw 0;
      if(r.claim!==null&&(!exact(r.claim,["hash","until","mode","actor"])||!hex(r.claim.hash,64)||!epoch(r.claim.until)||
        !["submit","recover"].includes(r.claim.mode)||!str(r.claim.actor,254)))throw 0;
      if(r.review!==null&&(!exact(r.review,["by","at","decision","reason"])||!str(r.review.by,254)||!epoch(r.review.at)||
        !["accept","reject"].includes(r.review.decision)||!str(r.review.reason,2000)||!r.review.reason.trim()))throw 0;
      if(r.status==="queued"&&(r.submittedAt!==null||r.claim!==null||r.result!==null||r.review!==null))throw 0;
      if(r.status==="submitting"&&(!r.claim||r.submittedAt===null))throw 0;
      if(r.status!=="submitting"&&r.claim!==null)throw 0;
      if(["review-required","accepted"].includes(r.status)&&!r.result)throw 0;
      if(r.status==="accepted"&&r.review?.decision!=="accept"||r.status==="rejected"&&r.review?.decision!=="reject")throw 0;
      ids.add(r.id);
    }
    return s;
  }catch{return fail("unavailable","Screening metadata needs review. No request was created or resent.");}
}
export class CampaignScreening {
  constructor(private access:CampaignAccess,private port:AccessPort,private now=()=>Date.now()){}
  private async snapshot(s:Principal,ref:CampaignRef){
    const x=await this.access.read(s,ref,"edit"),raw=await this.port.read({tenantId:ref.tenantId,id:screeningId(ref.id)});
    if((x.state?.screening===true)!==(raw!==null))fail("unavailable","Screening registry anchor is missing or inconsistent. No request was created or resent.");
    return {...x,rawScreening:raw,registry:parse(raw,ref)};
  }
  private source(body:string,id:number){try{return screeningSource(body,id);}catch{return fail("invalid","Supply the saved person's first name, last name and two-letter state; review source identity and exclusions.");}}
  private async commit(x:Awaited<ReturnType<CampaignScreening["snapshot"]>>,ref:CampaignRef,body?:string){
    x.registry.revision++;const next=JSON.stringify(x.registry);parse(next,ref);
    const nextAccess=x.rawScreening===null?JSON.stringify({...(x.state??{kind:"launch-access-v1",version:1,tenantId:ref.tenantId,campaignId:ref.id,members:[],invites:[]}),
      revision:(x.state?.revision??0)+1,screening:true}):undefined;
    if(nextAccess)parseAccess(nextAccess,ref);
    await this.port.commit({actor:x.actor,ref,expected:x.raw,expectedBody:x.body!,
      screening:{expected:x.rawScreening,next},...(nextAccess?{next:nextAccess}:{}),...(body!==undefined?{body,name:JSON.parse(body).name}:{})});
  }
  private request(x:Awaited<ReturnType<CampaignScreening["snapshot"]>>,id:unknown){
    if(!hex(id,20))return fail("invalid","Invalid screening request.");
    return x.registry.requests.find(r=>r.id===id)??fail("not-found","Screening request not found.");
  }
  async list(s:Principal,ref:CampaignRef){
    const x=await this.snapshot(s,ref),now=this.now();
    return {revision:x.registry.revision,requests:x.registry.requests.map(({claim,previousDs,...r})=>({...r,
      status:r.status==="submitting"&&claim!.until<=now?"recovery-required":r.status,
      leaseUntil:claim?.until??null}))};
  }
  async prepare(s:Principal,ref:CampaignRef,cptid:number){
    const x=await this.snapshot(s,ref),source=this.source(x.body!,cptid),digest=hash(source.identity);
    const existing=x.registry.requests.find(r=>r.inputDigest===digest&&r.cptid===cptid);
    if(existing)return {id:existing.id,status:existing.status,existing:true};
    if(x.registry.requests.length>=5000)fail("unavailable","Screening history safety limit reached. Archive review is required; this is not a billing allowance.");
    const r:ScreeningManifest={id:randomBytes(10).toString("hex"),cptid,recordKey:source.person.recordKey,input:source.input,
      inputDigest:digest,identity:source.identity,previousDs:source.previousDs,createdBy:x.actor.email,createdAt:this.now(),
      status:"queued",submittedAt:null,claim:null,result:null,review:null,failure:null};
    x.registry.requests.push(r);await this.commit(x,ref);return {id:r.id,status:r.status,existing:false};
  }
  async claim(s:Principal,ref:CampaignRef,id:string,mode:"submit"|"recover"){
    const x=await this.snapshot(s,ref),r=this.request(x,id),now=this.now();
    if(!["submit","recover"].includes(mode))fail("invalid","Invalid screening operation.");
    if(x.registry.requests.some(q=>q.claim&&q.claim.until>now))fail("conflict","A campaign screening is already in progress.");
    if(mode==="submit"&&(r.status!=="queued"||r.submittedAt!==null))fail("conflict","Submission was already claimed. Recover the stored profile; never resend.");
    if(mode==="recover"&&!(r.status==="recovery-required"||r.status==="submitting"&&r.claim!.until<=now))fail("conflict","Stored-profile recovery is not available.");
    const source=this.source(x.body!,r.cptid);
    if(hash(source.identity)!==r.inputDigest){r.status="stale";r.claim=null;r.failure="source-changed";await this.commit(x,ref);fail("conflict","Source identity changed. Review it before preparing a new request.");}
    const token=randomBytes(32).toString("hex");r.status="submitting";r.submittedAt??=now;
    r.claim={hash:hash(token),until:now+120_000,mode,actor:x.actor.email};await this.commit(x,ref);
    return {id:r.id,token,mode,input:r.input};
  }
  private checkClaim(x:Awaited<ReturnType<CampaignScreening["snapshot"]>>,r:ScreeningManifest,token:string){
    if(!hex(token,64)||r.status!=="submitting"||!r.claim||r.claim.actor!==x.actor.email||
      !timingSafeEqual(Buffer.from(r.claim.hash),Buffer.from(hash(token)))||r.claim.until<=this.now())fail("conflict","Screening claim expired or changed. Use stored-profile recovery; do not resubmit.");
  }
  async validateClaim(s:Principal,ref:CampaignRef,id:string,token:string){
    const x=await this.snapshot(s,ref),r=this.request(x,id);this.checkClaim(x,r,token);
    const source=this.source(x.body!,r.cptid);
    if(hash(source.identity)!==r.inputDigest||source.previousDs!==r.previousDs)fail("conflict","Source identity or rating changed. No provider request is permitted.");
    return {id:r.id,input:r.input,mode:r.claim!.mode};
  }
  async finish(s:Principal,ref:CampaignRef,id:string,token:string,outcome:"result"|"ambiguous"|"missing-stored",result?:ScreeningResult){
    const x=await this.snapshot(s,ref),r=this.request(x,id);this.checkClaim(x,r,token);
    if(!["result","ambiguous","missing-stored"].includes(outcome)||outcome==="result"&&!validScreeningResult(result))fail("invalid","Invalid screening result.");
    let same=false;try{const source=screeningSource(x.body!,r.cptid);same=hash(source.identity)===r.inputDigest&&source.previousDs===r.previousDs;}catch{}
    r.claim=null;r.result=outcome==="result"?result!:null;
    r.status=!same?"stale":outcome==="result"?"review-required":"recovery-required";
    r.failure=!same?"source-changed":outcome==="result"?null:outcome;
    await this.commit(x,ref);return {id:r.id,status:r.status};
  }
  async review(s:Principal,ref:CampaignRef,id:string,decision:"accept"|"reject",reason:string,confirmed:boolean){
    if(!["accept","reject"].includes(decision)||!str(reason,2000)||!reason.trim()||!confirmed)fail("invalid","Confirm identity/evidence review and enter a reason.");
    const x=await this.snapshot(s,ref),r=this.request(x,id);
    if(!["review-required","accepted"].includes(r.status)&&!(decision==="reject"&&["recovery-required","stale","queued"].includes(r.status)))fail("conflict","This request is not ready for review.");
    let body:string|undefined;
    if(decision==="accept"){
      const source=this.source(x.body!,r.cptid);
      if(hash(source.identity)!==r.inputDigest||(source.previousDs!==r.previousDs&&source.person.ds?.provenance?.requestId!==r.id))fail("conflict","Source identity or saved rating changed. Existing evidence was not replaced.");
      const evidence=r.result;
      if(!evidence||evidence.estimatedCapacity===null||!evidence.identityEvidence.length)return fail("invalid","Underlying identity evidence and a capacity estimate are required; a summary alone cannot be accepted.");
      source.person.ds={source:"donorsearch",confidence:"high",rating:evidence.rating,capacity:evidence.estimatedCapacity,
        provenance:{requestId:r.id,identity:r.identity,inputDigest:r.inputDigest,reviewedBy:x.actor.email,reviewedAt:this.now(),capacityHorizonYears:evidence.capacityHorizonYears}};
      body=JSON.stringify(source.campaign);
    }
    if(decision==="reject"&&r.status==="accepted"){
      const campaign=JSON.parse(x.body!),person=campaign.constituents?.find((c:{cptid:number})=>c.cptid===r.cptid);
      if(person?.ds?.provenance?.requestId===r.id){person.ds.confidence="review";body=JSON.stringify(campaign);}
    }
    r.status=decision==="accept"?"accepted":"rejected";r.claim=null;r.review={by:x.actor.email,at:this.now(),decision,reason:reason.trim()};
    await this.commit(x,ref,body);return {id:r.id,status:r.status};
  }
}
export async function runScreening(service:CampaignScreening,s:Principal,c:ScreeningCommand):Promise<unknown>{
  if(!c||typeof c.op!=="string")fail("invalid","Invalid screening request.");
  switch(c.op){
    case "list":return service.list(s,c.ref);
    case "prepare":return service.prepare(s,c.ref,c.cptid!);
    case "claim":return service.claim(s,c.ref,c.id!,c.mode!);
    case "validate":return service.validateClaim(s,c.ref,c.id!,c.token!);
    case "finish":return service.finish(s,c.ref,c.id!,c.token!,c.outcome!,c.result);
    case "review":return service.review(s,c.ref,c.id!,c.decision!,c.reason!,c.confirmed===true);
  }
  return fail("invalid","Invalid screening request.");
}
