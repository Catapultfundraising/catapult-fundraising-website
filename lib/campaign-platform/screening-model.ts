// Durable protocol only. No provider, environment, scheduler or paid side effects.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { AccessError, CampaignAccess, parseAccess, screeningTestBudgetRef, type AccessPort, type CampaignRef, type Principal } from "./access-model";
import { screeningSource, type ScreeningInput } from "./screening-source";
import { screeningUsage, screeningQuote, validBulkMetadata, type ScreeningBatch, type ScreeningAllocation } from "./screening-bulk";
import { requireTestScope,testScopeDigest,testHash,validTestBudget,reserveTestOperation,testBudgetSummary,
 type ScreeningTestScope,type ScreeningTestBudget } from "./screening-test-policy";
export type IdentityEvidence = {section:string;name:string;address:string;city:string;state:string;quality:string};
export type ScreeningResult = {source:"donorsearch";identityReview:"required";capacityHorizonYears:5;
  estimatedCapacity:number|null;rating:string;hasDetailedRecords:boolean;identityEvidence:IdentityEvidence[]};
type Status="queued"|"submitting"|"recovery-required"|"review-required"|"accepted"|"rejected"|"stale"|"no-match";
type Claim={hash:string;until:number;mode:"submit"|"recover";actor:string};
export type ScreeningManifest={id:string;cptid:number;recordKey:string;input:ScreeningInput;inputDigest:string;identity:string;previousDs:string;
  createdBy:string;createdAt:number;status:Status;submittedAt:number|null;claim:Claim|null;result:ScreeningResult|null;
  review:null|{by:string;at:number;decision:"accept"|"reject";reason:string};failure:null|"ambiguous"|"missing-stored"|"source-changed";
  acceptedAt?:number;allocation?:ScreeningAllocation};
type Registry={kind:"launch-screening-v1";version:1;tenantId:string;campaignId:string;revision:number;requests:ScreeningManifest[];batch?:ScreeningBatch;testBudget?:ScreeningTestBudget};
export type ScreeningCommand={op:string;ref:CampaignRef;cptid?:number;id?:string;mode?:"submit"|"recover";token?:string;
  outcome?:"result"|"no-match"|"ambiguous"|"missing-stored";result?:ScreeningResult;decision?:"accept"|"reject";reason?:string;confirmed?:boolean;
  digest?:string;quantity?:number;totalCents?:number;testScopeDigest?:string};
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
    if(!s||!exact(s,["kind","version","tenantId","campaignId","revision","requests",...(s.batch!==undefined?["batch"]:[]),...(s.testBudget!==undefined?["testBudget"]:[])])||s.kind!=="launch-screening-v1"||s.version!==1||
      s.tenantId!==ref.tenantId||s.campaignId!==ref.id||!Number.isSafeInteger(s.revision)||s.revision<0||!Array.isArray(s.requests)||s.requests.length>5000)throw 0;
    const ids=new Set<string>();
    for(const r of s.requests){
      if(!r||!exact(r,["id","cptid","recordKey","input","inputDigest","identity","previousDs","createdBy","createdAt","status","submittedAt","claim","result","review","failure",...(r.acceptedAt!==undefined?["acceptedAt"]:[]),...(r.allocation!==undefined?["allocation"]:[])])||
        !hex(r.id,20)||ids.has(r.id)||!Number.isSafeInteger(r.cptid)||r.cptid<100001||!str(r.recordKey,512)||!r.recordKey||
        !str(r.createdBy,254)||!epoch(r.createdAt)||!str(r.identity,4000)||!str(r.previousDs,16000)||!hex(r.inputDigest,64)||r.inputDigest!==hash(r.identity)||
        !["queued","submitting","recovery-required","review-required","accepted","rejected","stale","no-match"].includes(r.status)||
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
      if(r.status==="no-match"&&(r.acceptedAt===undefined||r.result!==null||r.claim!==null))throw 0;
      ids.add(r.id);
    }
    if(!validBulkMetadata(s.batch,s.requests))throw 0;
    if(s.testBudget!==undefined&&!validTestBudget(s.testBudget,s.requests))throw 0;
    return s;
  }catch{return fail("unavailable","Screening metadata needs review. No request was created or resent.");}
}
export class CampaignScreening {
  private readonly testScope:ScreeningTestScope|null;
  constructor(private access:CampaignAccess,private port:AccessPort,private now=()=>Date.now(),testScope:ScreeningTestScope|null=null){
    this.testScope=testScope?structuredClone(testScope):null;
  }
  private async snapshot(s:Principal,ref:CampaignRef){
    const x=await this.access.read(s,ref,"edit"),raw=await this.port.read({tenantId:ref.tenantId,id:screeningId(ref.id)});
    if((x.state?.screening===true)!==(raw!==null))fail("unavailable","Screening registry anchor is missing or inconsistent. No request was created or resent.");
    const registry=parse(raw,ref);
    if((x.state?.screeningTest??null)!==(registry.testBudget?.scopeDigest??null))
      fail("unavailable","The original test budget anchor is missing or inconsistent. No operation may be repeated.");
    const rawTestBudget=this.testScope?await this.port.read(screeningTestBudgetRef):undefined;
    if(rawTestBudget!==undefined&&rawTestBudget!==(registry.testBudget?JSON.stringify(registry.testBudget):null))
      fail("unavailable","The fixed store test budget belongs to another scope or needs reconciliation. It cannot be reset.");
    return {...x,rawScreening:raw,registry,rawTestBudget};
  }
  private source(body:string,id:number){try{return screeningSource(body,id);}catch{return fail("invalid","Supply the saved person's first name, last name and two-letter state; review source identity and exclusions.");}}
  private async commit(x:Awaited<ReturnType<CampaignScreening["snapshot"]>>,ref:CampaignRef,body?:string){
    x.registry.revision++;const next=JSON.stringify(x.registry);parse(next,ref);
    const nextAccess=x.rawScreening===null||x.registry.testBudget&&x.state?.screeningTest!==x.registry.testBudget.scopeDigest?JSON.stringify({...(x.state??{kind:"launch-access-v1",version:1,tenantId:ref.tenantId,campaignId:ref.id,members:[],invites:[]}),
      revision:(x.state?.revision??0)+1,screening:true,...(x.registry.testBudget?{screeningTest:x.registry.testBudget.scopeDigest}:{})}):undefined;
    if(nextAccess)parseAccess(nextAccess,ref);
    await this.port.commit({actor:x.actor,ref,expected:x.raw,expectedBody:x.body!,
      screening:{expected:x.rawScreening,next},...(x.rawTestBudget!==undefined&&x.registry.testBudget?{testBudget:{expected:x.rawTestBudget,next:JSON.stringify(x.registry.testBudget)}}:{}),
      ...(nextAccess?{next:nextAccess}:{}),...(body!==undefined?{body,name:JSON.parse(body).name}:{})});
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
    if(x.registry.requests.some(r=>r.submittedAt!==null&&(r.cptid===cptid||r.recordKey===source.person.recordKey)))
      fail("conflict","This stable prospect already has a submitted request. Changed input does not authorize another search; recover the original request or hold for reviewed re-screen policy.");
    if(x.registry.requests.length>=5000)fail("unavailable","Screening history safety limit reached. Archive review is required; this is not a billing allowance.");
    const r:ScreeningManifest={id:randomBytes(10).toString("hex"),cptid,recordKey:source.person.recordKey,input:source.input,
      inputDigest:digest,identity:source.identity,previousDs:source.previousDs,createdBy:x.actor.email,createdAt:this.now(),
      status:"queued",submittedAt:null,claim:null,result:null,review:null,failure:null};
    x.registry.requests.push(r);await this.commit(x,ref);return {id:r.id,status:r.status,existing:false};
  }
  private checkedTest(x:Awaited<ReturnType<CampaignScreening["snapshot"]>>,ref:CampaignRef,r:ScreeningManifest,digest:string,allowFinish=false){
    const policy=requireTestScope(this.testScope,this.now(),x.actor,ref,allowFinish);
    if(x.role!=="administrator")fail("denied","The approved test actor must remain a campaign administrator.");
    if(digest!==testScopeDigest(policy)||r.id!==policy.requestId||r.cptid!==policy.cptid||r.recordKey!==policy.recordKey||
      r.inputDigest!==policy.inputDigest||testHash(r.previousDs)!==policy.previousDsDigest)
      fail("conflict","The approved test request or immutable input changed. No provider operation is permitted.");
    if(x.registry.testBudget&&x.registry.testBudget.scopeDigest!==digest)fail("conflict","The original test budget cannot be replaced by new configuration.");
    return policy;
  }
  async testStatus(s:Principal,ref:CampaignRef,digest:string){
    const x=await this.snapshot(s,ref),policy=requireTestScope(this.testScope,this.now(),x.actor,ref,true),
      r=this.request(x,policy.requestId);
    this.checkedTest(x,ref,r,digest,true);
    return {...testBudgetSummary(x.registry.testBudget),requestStatus:r.status,configured:true};
  }
  async claim(s:Principal,ref:CampaignRef,id:string,mode:"submit"|"recover",testDigest?:string){
    const x=await this.snapshot(s,ref),r=this.request(x,id),now=this.now();
    const testPolicy=testDigest!==undefined?this.checkedTest(x,ref,r,testDigest):null;
    if(testPolicy&&!x.registry.testBudget&&mode!=="submit")fail("conflict","Start only with the original bounded submission; an ordinary request cannot be adopted to bypass the test cap.");
    if(x.registry.testBudget?.requestId===r.id&&!testPolicy)fail("conflict","This request is bound to the capped test protocol; ordinary claim/recovery cannot bypass its reservations.");
    if(!["submit","recover"].includes(mode))fail("invalid","Invalid screening operation.");
    if(x.registry.requests.some(q=>q.claim&&q.claim.until>now))fail("conflict","A campaign screening is already in progress.");
    if(mode==="submit"&&(r.status!=="queued"||r.submittedAt!==null))fail("conflict","Submission was already claimed. Recover the stored profile; never resend.");
    if(mode==="submit"){
      if(x.registry.requests.some(q=>q.id!==r.id&&q.submittedAt!==null&&(q.cptid===r.cptid||q.recordKey===r.recordKey)))
        fail("conflict","This stable prospect already has a submitted request. Intentional re-screening is held.");
      const batch=x.registry.batch;
      if(!testPolicy&&batch?.items.some(i=>i.requestId===r.id)&&(batch.state!=="running"||batch.startedBy?.email!==x.actor.email||batch.startedBy?.tenantId!==x.actor.tenantId))
        fail("conflict","The batch is paused or owned by another runner. Resume explicitly before submitting.");
      const usage=screeningUsage(x.registry.requests);
      if(usage.reserved>=usage.included){
        const c=batch?.consent;
        const spent=x.registry.requests.filter(q=>q.allocation?.approval?.id===c?.id&&q.allocation?.kind==="excess").length;
        if(!c||!c.requestIds.includes(r.id)||spent>=c.quantity){
          if(batch){batch.state="paused";await this.commit(x,ref);}
          return fail("conflict","Campaign allowance reached. An administrator must approve the exact remaining quantity and price before another submission.");
        }
        // Consent issuer must still be an administrator immediately before the
        // new claim; ACL CAS prevents a completed revoke racing this write.
        try{await this.access.read((await this.port.account(c.by))??{email:"",tenantId:""},ref,"admin");}
        catch{batch!.state="paused";await this.commit(x,ref);return fail("conflict","The excess approval issuer is no longer authorized. A current administrator must review and approve the remaining quantity.");}
        r.allocation={at:now,kind:"excess",unitCents:40,approval:{id:c.id,batchId:batch!.id,digest:c.digest,by:c.by,at:c.at,quantity:c.quantity,totalCents:c.totalCents}};
      }else r.allocation={at:now,kind:"included",unitCents:0,approval:null};
    }
    if(mode==="recover"&&!(r.status==="recovery-required"||r.status==="submitting"&&r.claim!.until<=now))fail("conflict","Stored-profile recovery is not available.");
    let source:ReturnType<CampaignScreening["source"]>;
    try{source=this.source(x.body!,r.cptid);}catch{
      if(mode==="submit")delete r.allocation;r.status="stale";r.claim=null;r.failure="source-changed";
      if(x.registry.batch)x.registry.batch.state="paused";
      await this.commit(x,ref);return fail("conflict","Source identity is no longer eligible. Review and refresh the paused plan; no request was sent.");
    }
    if(hash(source.identity)!==r.inputDigest||source.previousDs!==r.previousDs){if(mode==="submit")delete r.allocation;r.status="stale";r.claim=null;r.failure="source-changed";if(x.registry.batch)x.registry.batch.state="paused";await this.commit(x,ref);fail("conflict","Source identity or saved rating changed. Review it before preparing a new request.");}
    const token=randomBytes(32).toString("hex");r.status="submitting";r.submittedAt??=now;
    if(testPolicy)x.registry.testBudget=reserveTestOperation(x.registry.testBudget,testPolicy,mode,hash(token),now);
    r.claim={hash:hash(token),until:now+120_000,mode,actor:x.actor.email};await this.commit(x,ref);
    return {id:r.id,token,mode,input:r.input};
  }
  private checkClaim(x:Awaited<ReturnType<CampaignScreening["snapshot"]>>,r:ScreeningManifest,token:string){
    if(!hex(token,64)||r.status!=="submitting"||!r.claim||r.claim.actor!==x.actor.email||
      !timingSafeEqual(Buffer.from(r.claim.hash),Buffer.from(hash(token)))||r.claim.until<=this.now())fail("conflict","Screening claim expired or changed. Use stored-profile recovery; do not resubmit.");
  }
  async validateClaim(s:Principal,ref:CampaignRef,id:string,token:string,testDigest?:string){
    const x=await this.snapshot(s,ref),r=this.request(x,id);this.checkClaim(x,r,token);
    if(testDigest!==undefined){
      this.checkedTest(x,ref,r,testDigest);
      if(!x.registry.testBudget?.reservations.some(q=>q.claimHash===hash(token)&&q.outcome===null))
        fail("conflict","The durable test reservation is missing or already completed.");
    }else if(x.registry.testBudget?.requestId===r.id)fail("conflict","Use the original capped test protocol.");
    const source=this.source(x.body!,r.cptid);
    if(hash(source.identity)!==r.inputDigest||source.previousDs!==r.previousDs)fail("conflict","Source identity or rating changed. No provider request is permitted.");
    const b=x.registry.batch;
    if(testDigest===undefined&&r.claim!.mode==="submit"&&b?.items.some(i=>i.requestId===id)&&(b.state!=="running"||b.startedBy?.email!==x.actor.email||b.startedBy?.tenantId!==x.actor.tenantId))
      fail("conflict","The batch was paused or its runner changed. No provider request is permitted.");
    if(r.claim!.mode==="submit"&&r.allocation?.approval){
      const approver=await this.port.account(r.allocation.approval.by);
      const checked=await this.access.read(approver??{email:"",tenantId:""},ref,"admin").catch(()=>
        fail("conflict","The excess approval issuer is no longer authorized. No provider request is permitted."));
      if(checked.raw!==x.raw||checked.body!==x.body)fail("conflict","Campaign access or source changed during validation. No provider request is permitted.");
    }
    return {id:r.id,input:r.input,mode:r.claim!.mode};
  }
  async finish(s:Principal,ref:CampaignRef,id:string,token:string,outcome:"result"|"no-match"|"ambiguous"|"missing-stored",result?:ScreeningResult,testDigest?:string){
    const x=await this.snapshot(s,ref),r=this.request(x,id);this.checkClaim(x,r,token);
    if(testDigest!==undefined){
      this.checkedTest(x,ref,r,testDigest,true);
      const reservation=x.registry.testBudget?.reservations.find(q=>q.claimHash===hash(token)&&q.outcome===null);
      if(!reservation)fail("conflict","The original capped test reservation is unavailable.");
      reservation!.outcome=outcome;
    }else if(x.registry.testBudget?.requestId===r.id)fail("conflict","Use the original capped test protocol.");
    if(!["result","no-match","ambiguous","missing-stored"].includes(outcome)||outcome==="result"&&!validScreeningResult(result)||outcome==="no-match"&&r.claim!.mode!=="submit")fail("invalid","Invalid screening result.");
    let same=false;try{const source=screeningSource(x.body!,r.cptid);same=hash(source.identity)===r.inputDigest&&source.previousDs===r.previousDs;}catch{}
    r.claim=null;r.result=outcome==="result"?result!:null;
    if(outcome==="result"||outcome==="no-match")r.acceptedAt??=this.now();
    r.status=!same?"stale":outcome==="result"?"review-required":outcome==="no-match"?"no-match":"recovery-required";
    r.failure=!same?"source-changed":outcome==="result"||outcome==="no-match"?null:outcome;
    // One uncertain outcome stops the batch, never auto-reads or re-submits.
    if(x.registry.batch&&(r.status==="recovery-required"||r.status==="stale"))x.registry.batch.state="paused";
    await this.commit(x,ref);return {id:r.id,status:r.status};
  }
  async bulkList(s:Principal,ref:CampaignRef){
    const x=await this.snapshot(s,ref),b=x.registry.batch,now=this.now();
    const items=b?.items.map(i=>({...i,status:i.held??(()=>{
      const r=x.registry.requests.find(r=>r.id===i.requestId)!;
      return r.status==="submitting"&&r.claim!.until<=now?"recovery-required":r.status;
    })()}));
    const progress:Record<string,number>={};
    for(const i of items??[])progress[i.status]=(progress[i.status]??0)+1;
    return {revision:x.registry.revision,usage:screeningUsage(x.registry.requests),
      batch:b?{...b,quote:screeningQuote(x.registry.requests,b,hash(x.body!)),items:items!,progress}:null};
  }
  async bulkPrepare(s:Principal,ref:CampaignRef){
    const x=await this.snapshot(s,ref),prior=x.registry.batch;
    if(prior?.state==="running"||x.registry.requests.some(r=>r.claim&&r.claim.until>this.now()))fail("conflict","Pause the current batch and let its active claim settle before preparing another plan.");
    const people=JSON.parse(x.body!).constituents;
    if(!Array.isArray(people)||people.length>5000)fail("invalid","Supply a saved constituent file within the 5,000-person technical plan bound.");
    if(new Set(people.map((p:{cptid?:unknown}|null)=>p?.cptid)).size!==people.length||new Set(people.map((p:{recordKey?:unknown}|null)=>p?.recordKey)).size!==people.length)
      fail("invalid","Resolve duplicate stable constituent identities before preparing the file.");
    const batch:ScreeningBatch={id:randomBytes(10).toString("hex"),createdAt:this.now(),createdBy:x.actor.email,state:"paused",startedBy:null,consent:null,items:[]};
    for(const p of people){
      if(!p||!Number.isSafeInteger(p.cptid)||typeof p.recordKey!=="string")fail("invalid","Review stable constituent identities before preparing the file.");
      let held:ScreeningBatch["items"][number]["held"]=p.excluded?"excluded":null,request:ScreeningManifest|undefined;
      const submitted=x.registry.requests.find(r=>r.submittedAt!==null&&(r.cptid===p.cptid||r.recordKey===p.recordKey));
      if(!held){
        try{
          // The canonical projection uses only this supplied constituent.
          // Avoid reparsing a multi-megabyte original file for every person.
          const source=screeningSource(JSON.stringify({constituents:[p]}),p.cptid),digest=hash(source.identity);
          if(submitted){if(submitted.inputDigest===digest)request=submitted;else held="repeat-held";}
          else{
            request=x.registry.requests.find(r=>r.cptid===p.cptid&&r.inputDigest===digest&&r.previousDs===source.previousDs&&r.status==="queued");
            if(!request){
              request={id:randomBytes(10).toString("hex"),cptid:p.cptid,recordKey:p.recordKey,input:source.input,inputDigest:digest,
                identity:source.identity,previousDs:source.previousDs,createdBy:x.actor.email,createdAt:this.now(),status:"queued",submittedAt:null,claim:null,result:null,review:null,failure:null};
              x.registry.requests.push(request);
            }
          }
        }catch{held="missing-identity";}
      }
      batch.items.push({cptid:p.cptid,recordKey:p.recordKey,requestId:request?.id??null,held});
    }
    if(x.registry.requests.length>5000)fail("unavailable","Screening history safety limit reached. No partial plan was saved.");
    x.registry.batch=batch;await this.commit(x,ref);return {id:batch.id,state:batch.state};
  }
  async bulkPause(s:Principal,ref:CampaignRef){
    const x=await this.snapshot(s,ref);
    if(!x.registry.batch)fail("not-found","Prepare a file plan first.");
    x.registry.batch!.state="paused";await this.commit(x,ref);
    return {state:"paused",notice:"An already-dispatched request may finish; pausing prevents the next submission. Uncertain requests are recovery-only."};
  }
  async bulkConsent(s:Principal,ref:CampaignRef,digest:string,quantity:number,totalCents:number,confirmed:boolean){
    const x=await this.snapshot(s,ref);
    if(x.role!=="administrator")fail("denied","Only a campaign administrator can approve excess screening quantity.");
    const b=x.registry.batch;if(!b||b.state!=="paused")fail("conflict","Pause and reload the plan before approving excess quantity.");
    const q=screeningQuote(x.registry.requests,b!,hash(x.body!));
    if(!confirmed||q.digest!==digest||q.quantity!==quantity||q.totalCents!==totalCents||quantity<=0)
      fail("conflict","The screening quantity or price changed. Reload and review the exact quote.");
    b!.consent={id:randomBytes(10).toString("hex"),digest,quantity,totalCents,by:x.actor.email,at:this.now(),unitCents:40,
      requestIds:b!.items.flatMap(i=>i.requestId?[i.requestId]:[])};
    await this.commit(x,ref);return {approved:true,charged:false};
  }
  async bulkResume(s:Principal,ref:CampaignRef){
    const x=await this.snapshot(s,ref),b=x.registry.batch;
    if(!b)fail("not-found","Prepare a file plan first.");
    if(x.registry.requests.some(r=>r.status==="recovery-required"||r.status==="submitting"&&r.claim!.until<=this.now()))
      fail("conflict","Reconcile uncertain original requests before resuming. Recovery never submits a second search.");
    const q=screeningQuote(x.registry.requests,b!,hash(x.body!));
    if(q.quantity&&(!b!.consent||b!.consent.digest!==q.digest||b!.consent.quantity!==q.quantity))
      fail("conflict","Administrator approval of the current exact excess quantity is required.");
    b!.state="running";b!.startedBy=x.actor;await this.commit(x,ref);return {state:"running"};
  }
  async bulkNext(s:Principal,ref:CampaignRef){
    const x=await this.snapshot(s,ref),b=x.registry.batch;
    if(!b||b.state!=="running")return {id:null,state:"paused"};
    if(b.startedBy?.email!==x.actor.email||b.startedBy.tenantId!==x.actor.tenantId)fail("denied","Only the explicitly resumed runner may advance this plan.");
    if(x.registry.requests.some(r=>r.status==="submitting"&&r.claim!.until>this.now()))return {id:null,state:"busy"};
    if(x.registry.requests.some(r=>r.status==="recovery-required"||r.status==="submitting")){
      b.state="paused";await this.commit(x,ref);return {id:null,state:"paused",reason:"claim-or-recovery"};
    }
    const next=b.items.map(i=>x.registry.requests.find(r=>r.id===i.requestId)).find(r=>r?.status==="queued");
    if(!next){b.state="paused";await this.commit(x,ref);return {id:null,state:"complete"};}
    return {id:next.id,state:"running"};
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
  if(c.op.startsWith("test")&&!hex(c.testScopeDigest,64))fail("invalid","An exact reviewed test scope is required.");
  switch(c.op){
    case "testStatus":return service.testStatus(s,c.ref,c.testScopeDigest!);
    case "testClaim":return service.claim(s,c.ref,c.id!,c.mode!,c.testScopeDigest!);
    case "testValidate":return service.validateClaim(s,c.ref,c.id!,c.token!,c.testScopeDigest!);
    case "testFinish":return service.finish(s,c.ref,c.id!,c.token!,c.outcome!,c.result,c.testScopeDigest!);
    case "bulkList":return service.bulkList(s,c.ref);
    case "bulkPrepare":return service.bulkPrepare(s,c.ref);
    case "bulkPause":return service.bulkPause(s,c.ref);
    case "bulkConsent":return service.bulkConsent(s,c.ref,c.digest!,c.quantity!,c.totalCents!,c.confirmed===true);
    case "bulkResume":return service.bulkResume(s,c.ref);
    case "bulkNext":return service.bulkNext(s,c.ref);
    case "list":return service.list(s,c.ref);
    case "prepare":return service.prepare(s,c.ref,c.cptid!);
    case "claim":return service.claim(s,c.ref,c.id!,c.mode!);
    case "validate":return service.validateClaim(s,c.ref,c.id!,c.token!);
    case "finish":return service.finish(s,c.ref,c.id!,c.token!,c.outcome!,c.result);
    case "review":return service.review(s,c.ref,c.id!,c.decision!,c.reason!,c.confirmed===true);
  }
  return fail("invalid","Invalid screening request.");
}
