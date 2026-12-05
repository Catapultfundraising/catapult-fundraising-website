import "server-only";
import {createHash,createHmac,timingSafeEqual} from "node:crypto";
import type {PortalClient} from "@/lib/portal-v2/clients";
import {exact,generation,isObject,iso,sha,type Source} from "./documents";
import type {CurrentSources,DocumentStore,PrivateRead} from "./documents-store.server";
import {sourceSnapshot,stillCurrent} from "./documents-store.server";
import {productionAllowlistDigest,productionSourcesReady} from "./production-documents.server";
import reviewed from "./weekly-source-inventory.json";

const hash=(x:Uint8Array|string)=>createHash("sha256").update(x).digest("hex");
const encode=(x:unknown)=>Buffer.from(JSON.stringify(x));
export const inventorySha256=hash(JSON.stringify(reviewed));
export const VERIFICATION_PREFIX="employee-cat-source-verifications/v1";
export type Binding=typeof reviewed.sources[number];
export const bindings=reviewed.sources;
export const revalidationEnabled=()=>process.env.VERCEL_ENV==="production"&&process.env.EMPLOYEE_CAT_REVALIDATION_ENABLED==="1";
export const headPath=(b:Binding)=>`${VERIFICATION_PREFIX}/${b.client}/${b.sourceId}/current.json`;
export const holdPath=(b:Binding)=>`${VERIFICATION_PREFIX}/${b.client}/${b.sourceId}/review-hold.json`;
export const checkPath=(b:Binding)=>`${VERIFICATION_PREFIX}/${b.client}/${b.sourceId}/check-state.json`;
export const startedPath=(b:Binding)=>`${VERIFICATION_PREFIX}/${b.client}/${b.sourceId}/renewal-started.json`;
export const receiptPath=(b:Binding,runId:string)=>`${VERIFICATION_PREFIX}/${b.client}/${b.sourceId}/receipts/${runId}.json`;
type Ref={runId:string;sha256:string};
type Check={schema:"employee-cat-source-check/v1";inventorySha256:string;binding:Binding;runId:string;
 phase:"pending"|"completing"|"completed"|"blocked";startedAt:string;completedAt:string|null;
 priorHead:Ref|null;receipt:Ref|null;observationSha256:string|null;signature:string};
type Outcome="unchanged"|"review_hold"|"transient";
export type Receipt={
 schema:"employee-cat-source-verification/v1";inventorySha256:string;activationId:string;allowlistSha256:string;
 binding:Binding;runId:string;observedAt:string;acceptedAt:string;method:"graph-metadata-exact-version-and-ancestry";
 observationSha256:string;outcome:Outcome;reasons:string[];previous:Ref|null;lastSuccessAt:string|null;held:boolean;signature:string;
};
export type Verification={checkedAt:string;held:boolean;status:Outcome|"original";fence:()=>Promise<boolean>};
const parse=(raw:PrivateRead)=>JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw.bytes)) as unknown;
const ref=(x:unknown):x is Ref=>isObject(x)&&exact(x,["runId","sha256"])&&generation(x.runId)&&sha(x.sha256);
function signature(x:Record<string,unknown>,domain="employee-cat-source-verification/v1"):string|null{
 const key=process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY;
 if(!key||key.length<32||key.length>256)return null;
 const unsigned={...x};delete unsigned.signature;
 return createHmac("sha256",key).update(domain+"\n").update(JSON.stringify(unsigned)).digest("hex");
}
type Hold={schema:"employee-cat-source-review-hold/v1";inventorySha256:string;activationId:string;allowlistSha256:string;binding:Binding;runId:string;observedAt:string;observationSha256:string;signature:string};
async function reviewHold(b:Binding,store:DocumentStore):Promise<boolean>{
 const raw=await store.read(holdPath(b),16000);if(!raw)return false;
 const x=parse(raw);
 if(!isObject(x)||!exact(x,["schema","inventorySha256","activationId","allowlistSha256","binding","runId","observedAt","observationSha256","signature"])||
 x.schema!=="employee-cat-source-review-hold/v1"||x.inventorySha256!==inventorySha256||x.activationId!==reviewed.activationId||
 x.allowlistSha256!==reviewed.allowlistSha256||JSON.stringify(x.binding)!==JSON.stringify(b)||!generation(x.runId)||!iso(x.observedAt)||
 Date.parse(x.observedAt)>Date.now()||!sha(x.observationSha256)||!sha(x.signature))throw Error("verification_hold");
 const expected=signature(x,"employee-cat-source-review-hold/v1");
 if(!expected||!timingSafeEqual(Buffer.from(expected,"hex"),Buffer.from(x.signature,"hex")))throw Error("verification_hold_signature");
 return true;
}
function receipt(x:unknown,b:Binding):x is Receipt{
 if(!isObject(x)||!exact(x,["schema","inventorySha256","activationId","allowlistSha256","binding","runId","observedAt","acceptedAt","method","observationSha256","outcome","reasons","previous","lastSuccessAt","held","signature"])||
 x.schema!=="employee-cat-source-verification/v1"||x.inventorySha256!==inventorySha256||x.activationId!==reviewed.activationId||
 x.allowlistSha256!==reviewed.allowlistSha256||JSON.stringify(x.binding)!==JSON.stringify(b)||!generation(x.runId)||
 !iso(x.observedAt)||!iso(x.acceptedAt)||Date.parse(x.observedAt)<=0||Date.parse(x.observedAt)>Date.parse(x.acceptedAt)||Date.parse(x.acceptedAt)>Date.now()||
 x.method!=="graph-metadata-exact-version-and-ancestry"||!sha(x.observationSha256)||
 !["unchanged","review_hold","transient"].includes(x.outcome as string)||!Array.isArray(x.reasons)||!x.reasons.length||x.reasons.length>16||
 x.reasons.some(r=>typeof r!=="string"||!REASONS.has(r))||!(x.previous===null||ref(x.previous))||
 !(x.lastSuccessAt===null||iso(x.lastSuccessAt)&&Date.parse(x.lastSuccessAt)<=Date.parse(x.observedAt))||typeof x.held!=="boolean")return false;
 if(x.outcome==="unchanged"&&(!x.held&&x.lastSuccessAt!==x.observedAt)||x.outcome==="review_hold"&&!x.held)return false;
 const expected=signature(x);
 return !!expected&&sha(x.signature)&&timingSafeEqual(Buffer.from(expected,"hex"),Buffer.from(x.signature,"hex"));
}
const REASONS=new Set(["same_version","metadata_eTag","metadata_cTag","metadata_size","metadata_lastModifiedDateTime","metadata_quickXorHash","ancestry_changed","missing","denied","deleted","incomplete","transient","prior_review_hold"]);
async function load(b:Binding,store:DocumentStore){
 const raw=await store.read(headPath(b),1000);
 if(!raw)return {raw:null,value:null};
 const r=parse(raw);if(!ref(r))throw Error("verification_head");
 const doc=await store.read(receiptPath(b,r.runId),16000);
 if(!doc||hash(doc.bytes)!==r.sha256)throw Error("verification_hash");
 const value=parse(doc);if(!receipt(value,b)||value.runId!==r.runId)throw Error("verification_receipt");
 return {raw,value};
}
const sameRaw=(a:PrivateRead|null,b:PrivateRead|null)=>a?!!b&&a.etag===b.etag&&a.bytes.equals(b.bytes):b===null;
const sameRef=(a:Ref|null,b:Ref|null)=>JSON.stringify(a)===JSON.stringify(b);
function signed(x:Record<string,unknown>,domain:string){
 const expected=signature(x,domain);
 return !!expected&&sha(x.signature)&&timingSafeEqual(Buffer.from(expected,"hex"),Buffer.from(x.signature,"hex"));
}
async function boundary(b:Binding,store:DocumentStore){
 const marker=await store.read(startedPath(b),16000),raw=await store.read(checkPath(b),16000);
 if(marker){
  const x=parse(marker);
  if(!isObject(x)||!exact(x,["schema","inventorySha256","binding","signature"])||x.schema!=="employee-cat-renewal-started/v1"||
   x.inventorySha256!==inventorySha256||JSON.stringify(x.binding)!==JSON.stringify(b)||!signed(x,"employee-cat-renewal-started/v1"))throw Error("verification_started");
 }
 let check:Check|null=null;
 if(raw){
  const x=parse(raw);
  if(!isObject(x)||!exact(x,["schema","inventorySha256","binding","runId","phase","startedAt","completedAt","priorHead","receipt","observationSha256","signature"])||
   x.schema!=="employee-cat-source-check/v1"||x.inventorySha256!==inventorySha256||JSON.stringify(x.binding)!==JSON.stringify(b)||
   !generation(x.runId)||!["pending","completing","completed","blocked"].includes(x.phase as string)||!iso(x.startedAt)||
   Date.parse(x.startedAt)>Date.now()||!(x.priorHead===null||ref(x.priorHead))||!(x.receipt===null||ref(x.receipt))||
   !(x.observationSha256===null||sha(x.observationSha256))||!signed(x,"employee-cat-source-check/v1"))throw Error("verification_check");
  const terminal=x.phase==="completed"||x.phase==="blocked";
  if(terminal?(!iso(x.completedAt)||Date.parse(x.completedAt)<Date.parse(x.startedAt)||Date.parse(x.completedAt)>Date.now()||
   !ref(x.receipt)||x.receipt.runId!==x.runId||!sha(x.observationSha256)):
   (x.completedAt!==null||x.receipt!==null||x.phase==="pending"&&x.observationSha256!==null||x.phase==="completing"&&!sha(x.observationSha256)))throw Error("verification_check_shape");
  check=x as Check;
 }
 const head=await load(b,store),held=await reviewHold(b,store);
 const current=head.raw?parse(head.raw) as Ref:null;
 // Never-renewed sources alone may fall back to original admission.
 const exists=!!marker||!!raw||!!head.raw||held;
 const inconsistent=exists&&(!marker||!raw);
 if(check?.phase==="completed"&&(!sameRef(check.receipt,current)||!head.value||head.value.outcome!=="unchanged"||
  head.value.held||head.value.observationSha256!==check.observationSha256||head.value.runId!==check.runId))throw Error("verification_completed_binding");
 const blocked=inconsistent||held||!!check&&check.phase!=="completed";
 return {marker,raw,check,head,held,blocked,exists};
}
function checkBytes(x:Check){x.signature=signature(x,"employee-cat-source-check/v1")!;return encode(x);}
async function bound(c:PortalClient,current:CurrentSources,store:DocumentStore){
 const b=bindings.find(b=>b.client===c)!,source=current.manifest.sources.find(s=>s.id===b.sourceId),a=await productionSourcesReady(store);
 if(!a||a.activationId!==reviewed.activationId||productionAllowlistDigest(a)!==reviewed.allowlistSha256||!source||!sourceBinding(c,current,source))throw Error("verification_binding");
 await sourceSnapshot(c,current.manifest,source.id,store);
 return b;
}
export async function beginCheck(c:PortalClient,runId:string,current:CurrentSources,store:DocumentStore){
 if(!revalidationEnabled()||!generation(runId))throw Error("verification_disabled");
 const b=await bound(c,current,store),before=await boundary(b,store);
 if(before.blocked||before.check?.runId===runId||await store.read(receiptPath(b,runId),16000))throw Error("verification_pending");
 // If this first marker write fails, no Graph observation is authorized. If
 // it commits but the pending CAS fails, missing state is itself fail-closed.
 if(!before.marker){
  const marker={schema:"employee-cat-renewal-started/v1",inventorySha256,binding:b,signature:""};
  marker.signature=signature(marker,"employee-cat-renewal-started/v1")!;
  await store.write(startedPath(b),encode(marker),null);
 }
 if(!sameRaw(before.head.raw,await store.read(headPath(b),1000))||!await stillCurrent(c,current,store))throw Error("verification_race");
 const pending:Check={schema:"employee-cat-source-check/v1",inventorySha256,binding:b,runId,phase:"pending",
  startedAt:new Date(Date.now()).toISOString(),completedAt:null,priorHead:before.head.raw?parse(before.head.raw) as Ref:null,
  receipt:null,observationSha256:null,signature:""};
 await store.write(checkPath(b),checkBytes(pending),before.raw?.etag??null);
 return verificationStatus(c,runId,current,store);
}
export function sourceBinding(c:PortalClient,current:CurrentSources,s:Source):Binding|null{
 const b=bindings.find(b=>b.client===c&&b.sourceId===s.id);
 return b&&current.manifest.generation===b.generation&&hash(JSON.stringify(current.manifest))===b.manifestSha256&&
 hash(JSON.stringify(s))===b.sourceBindingSha256?b:null;
}
export async function verificationForSource(c:PortalClient,current:CurrentSources,s:Source,store:DocumentStore):Promise<Verification>{
 const original:Verification={checkedAt:current.manifest.verifiedAt,held:false,status:"original",fence:async()=>true};
 // JAG shared meeting, Preview and any non-bound source never inherit a case check.
 if(process.env.VERCEL_ENV!=="production")return original;
 const b=sourceBinding(c,current,s);if(!b)return original;
 const a=await productionSourcesReady(store);
 if(!a||a.activationId!==reviewed.activationId||productionAllowlistDigest(a)!==reviewed.allowlistSha256)throw Error("verification_activation");
 const state=await boundary(b,store);
 return {checkedAt:state.head.value?.lastSuccessAt??current.manifest.verifiedAt,held:state.blocked,status:state.blocked?"review_hold":state.head.value?.outcome??"original",
  fence:async()=>{
   const after=await boundary(b,store);
   return !after.blocked&&sameRaw(state.raw,after.raw)&&sameRaw(state.marker,after.marker)&&sameRaw(state.head.raw,after.head.raw);
  }};
}
/** Purpose-auth read-only reconciliation; no arbitrary paths, listing or text. */
export async function verificationStatus(c:PortalClient,runId:string|null,current:CurrentSources,store:DocumentStore){
 const b=bindings.find(b=>b.client===c)!;
 const source=current.manifest.sources.find(s=>s.id===b.sourceId),a=await productionSourcesReady(store);
 if(!a||a.activationId!==reviewed.activationId||productionAllowlistDigest(a)!==reviewed.allowlistSha256||
 !source||!sourceBinding(c,current,source))throw Error("verification_binding");
 await sourceSnapshot(c,current.manifest,source.id,store);
 const control=await boundary(b,store),holdPresent=control.held,state=control.head;
 const targetRaw=runId?await store.read(receiptPath(b,runId),16000):null;
 let target:Receipt|null=null;
 if(targetRaw){
  const value=parse(targetRaw);
  if(!receipt(value,b)||value.runId!==runId)throw Error("verification_target");
  target=value;
 }
 const summary=(r:Receipt,raw:PrivateRead)=>({runId:r.runId,sha256:hash(raw.bytes),outcome:r.outcome,held:r.held,checkedAt:r.lastSuccessAt,observationSha256:r.observationSha256});
 const currentRaw=state.value?await store.read(receiptPath(b,state.value.runId),16000):null;
 if(state.value&&(!currentRaw||hash(currentRaw.bytes)!==(parse(state.raw!) as Ref).sha256))throw Error("verification_race");
 const after=await store.read(headPath(b),1000);
 if(state.raw?(!after||after.etag!==state.raw.etag||!after.bytes.equals(state.raw.bytes)):after!==null)throw Error("verification_race");
 const afterControl=await boundary(b,store);
 if(!sameRaw(control.raw,afterControl.raw)||!sameRaw(control.marker,afterControl.marker)||holdPresent!==afterControl.held||!await stillCurrent(c,current,store))throw Error("verification_race");
 if((target?.held||state.value?.held)&&!holdPresent)throw Error("verification_hold_missing");
 const value={schema:"employee-cat-source-reconciliation/v1",inventorySha256,activationId:a.activationId,allowlistSha256:reviewed.allowlistSha256,
  client:c,sourceId:b.sourceId,generation:b.generation,manifestSha256:b.manifestSha256,sourceBindingSha256:b.sourceBindingSha256,
  runId,checkedAt:new Date(Date.now()).toISOString(),holdPresent,renewalStarted:!!control.marker,
  check:control.check?{runId:control.check.runId,phase:control.check.phase,startedAt:control.check.startedAt,completedAt:control.check.completedAt,
   receipt:control.check.receipt,observationSha256:control.check.observationSha256}:null,
  availabilityBlocked:control.blocked||!!target&&(!control.marker||!control.raw),
  canBegin:!control.blocked&&(!target||!!control.marker&&!!control.raw),
  current:state.value&&currentRaw?summary(state.value,currentRaw):null,
  target:target&&targetRaw?summary(target,targetRaw):null,
  published:!!targetRaw&&!!state.raw&&(parse(state.raw) as Ref).runId===runId&&(parse(state.raw) as Ref).sha256===hash(targetRaw.bytes),signature:""};
 value.signature=signature(value,"employee-cat-source-reconciliation/v1")!;
 return value;
}

/** Normalized, text-free Graph observations. No URLs, selectors, content or
 * caller-selected replacement versions. The purpose-bound runner owns these. */
type Observation={itemId:string;status:"ok"|"missing"|"denied"|"transient";metadata:Record<string,unknown>|null};
export type ObservationRequest={client:PortalClient;runId:string;observedAt:string;observations:Observation[]};
export function parseObservationRequest(x:unknown):x is ObservationRequest{
 if(!isObject(x)||!exact(x,["client","runId","observedAt","observations"])||!bindings.some(b=>b.client===x.client)||
 !generation(x.runId)||!iso(x.observedAt)||Date.parse(x.observedAt)<=0||!Array.isArray(x.observations)||x.observations.length>21)return false;
 const b=bindings.find(b=>b.client===x.client)!;
 const ids=[b.identity.itemId,...b.identity.ancestry];
 if(x.observations.length!==ids.length)return false;
 return x.observations.every((o,i)=>isObject(o)&&exact(o,["itemId","status","metadata"])&&o.itemId===ids[i]&&
 ["ok","missing","denied","transient"].includes(o.status as string)&&
 (o.status==="ok"?isObject(o.metadata)&&exact(o.metadata,["id","driveId","parentId","deleted","isFile","isFolder","eTag","cTag","size","lastModifiedDateTime","quickXorHash"]):o.metadata===null));
}
export function classifyObservation(b:Binding,x:ObservationRequest):{outcome:Outcome;reasons:string[]}{
 const reasons=new Set<string>();
 x.observations.forEach((o,i)=>{
  if(o.status!=="ok"){reasons.add(o.status);return;}
  const m=o.metadata!;
  if(m.deleted===true){reasons.add("deleted");return;}
  if(m.deleted!==false||m.id!==o.itemId||m.driveId!==b.identity.driveId||typeof m.parentId!=="string"||!m.parentId||
    m.isFile!==(i===0)||m.isFolder!==(i!==0)){reasons.add("incomplete");return;}
  // The final own-client root's edge above its allowed scope is not followed.
  if(i<b.identity.ancestry.length&&m.parentId!==b.identity.ancestry[i])reasons.add("ancestry_changed");
  if(i===0){
   for(const key of ["eTag","cTag","size","lastModifiedDateTime","quickXorHash"] as const){
    if(m[key]===null||m[key]===undefined||m[key]===""){reasons.add("incomplete");}
    else if(m[key]!==b.baseline[key])reasons.add(`metadata_${key}`);
   }
  }
 });
 if(!reasons.size)return {outcome:"unchanged",reasons:["same_version"]};
 return {outcome:reasons.size===1&&reasons.has("transient")?"transient":"review_hold",reasons:Array.from(reasons)};
}
/** Sole mutation owner. Never receives or writes a corpus path or body.
 * Call only after purpose-specific authentication, still independently bind
 * the live sealed generation and source at this boundary. */
export async function recordObservation(x:ObservationRequest,current:CurrentSources,store:DocumentStore,now=Date.now()){
 if(!revalidationEnabled()||!parseObservationRequest(x))throw Error("verification_disabled");
 const b=bindings.find(b=>b.client===x.client)!;
 const source=current.manifest.sources.find(s=>s.id===b.sourceId);
 const a=await productionSourcesReady(store);
 if(!a||a.activationId!==reviewed.activationId||productionAllowlistDigest(a)!==reviewed.allowlistSha256||
 !source||!sourceBinding(x.client,current,source))throw Error("verification_binding");
 await sourceSnapshot(x.client,current.manifest,source.id,store);
 if(await reviewHold(b,store))throw Error("verification_review_hold");
 const control=await boundary(b,store);
 const observed=Date.parse(x.observedAt);
 if(observed>now||now-observed>120000||observed<Date.parse(current.manifest.verifiedAt))throw Error("verification_time");
 const before=await load(b,store),observationSha256=hash(JSON.stringify(x));
 const duplicate=await store.read(receiptPath(b,x.runId),16000);
 if(duplicate){
  const r=parse(duplicate);
  if(control.blocked||control.check?.phase!=="completed"||control.check.runId!==x.runId||
   !receipt(r,b)||r.observationSha256!==observationSha256||before.value?.runId!==x.runId)throw Error("verification_replay");
  return {outcome:r.outcome,reasons:r.reasons,held:r.held,checkedAt:r.lastSuccessAt,replayed:true};
 }
 if(!control.marker||!control.raw||!control.check||control.check.phase!=="pending"||control.check.runId!==x.runId||
  observed<Date.parse(control.check.startedAt)||!sameRef(control.check.priorHead,before.raw?parse(before.raw) as Ref:null))throw Error("verification_pending");
 if(before.value&&observed<=Date.parse(before.value.observedAt))throw Error("verification_order");
 // One exact completion body claims this run once. Failure at any later
 // write leaves a source-blocking pending/completing state, never old success.
 const completing:Check={...control.check,phase:"completing",observationSha256};
 await store.write(checkPath(b),checkBytes(completing),control.raw.etag);
 const claimed=await boundary(b,store);
 if(!claimed.raw||claimed.check?.phase!=="completing"||claimed.check.runId!==x.runId||claimed.check.observationSha256!==observationSha256)throw Error("verification_claim");
 const assessed=classifyObservation(b,x),held=!!before.value?.held||assessed.outcome==="review_hold";
 const outcome=held?"review_hold":assessed.outcome;
 const reasons=before.value?.held?["prior_review_hold"]:assessed.reasons;
 const previous=before.raw?parse(before.raw) as Ref:null;
 const value:Receipt={schema:"employee-cat-source-verification/v1",inventorySha256,activationId:a.activationId,allowlistSha256:reviewed.allowlistSha256,
 binding:b,runId:x.runId,observedAt:x.observedAt,acceptedAt:new Date(now).toISOString(),method:"graph-metadata-exact-version-and-ancestry",
 observationSha256,outcome,reasons,previous,lastSuccessAt:!held&&outcome==="unchanged"?x.observedAt:before.value?.lastSuccessAt??null,held,signature:""};
 value.signature=signature(value)!;
 const bytes=encode(value);
 // A review hold is durable independently of the mutable head. A concurrent
 // unchanged head or an ambiguous receipt/head write can NEVER hide it.
 if(held){
  const marker:Hold={schema:"employee-cat-source-review-hold/v1",inventorySha256,activationId:a.activationId,allowlistSha256:reviewed.allowlistSha256,
   binding:b,runId:x.runId,observedAt:x.observedAt,observationSha256,signature:""};
  marker.signature=signature(marker,"employee-cat-source-review-hold/v1")!;
  await store.write(holdPath(b),encode(marker),null);
 }
 // Immutable first, conditional head last. Any ambiguous write or CAS conflict
 // stops; an orphan must be reconciled, never blindly replayed.
 await store.write(receiptPath(b,x.runId),bytes,null);
 const latest=await store.read(headPath(b),1000);
 if(before.raw?(!latest||latest.etag!==before.raw.etag||!latest.bytes.equals(before.raw.bytes)):latest!==null)throw Error("verification_race");
 if(Date.now()-observed>120000)throw Error("verification_deadline");
 if(!await stillCurrent(x.client,current,store))throw Error("verification_corpus_changed");
 if(!held&&await reviewHold(b,store))throw Error("verification_review_hold");
 await store.write(headPath(b),encode({runId:x.runId,sha256:hash(bytes)}),before.raw?.etag??null);
 const published=await load(b,store),publishedRef={runId:x.runId,sha256:hash(bytes)};
 if(!published.raw||!sameRef(parse(published.raw) as Ref,publishedRef)||!await stillCurrent(x.client,current,store))throw Error("verification_publish");
 if(outcome==="unchanged"&&await reviewHold(b,store))throw Error("verification_review_hold");
 const completed:Check={...completing,phase:outcome==="unchanged"?"completed":"blocked",completedAt:new Date(Date.now()).toISOString(),receipt:publishedRef};
 await store.write(checkPath(b),checkBytes(completed),claimed.raw.etag);
 // Reader rebinds completed state to this actual head/receipt on EVERY read.
 const final=await boundary(b,store);
 if(!sameRef(final.check?.receipt??null,publishedRef)||!sameRaw(published.raw,final.head.raw))throw Error("verification_publish");
 return {outcome,reasons,held:final.blocked,checkedAt:value.lastSuccessAt,replayed:false};
}
