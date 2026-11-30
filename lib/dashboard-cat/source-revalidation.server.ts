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
export const receiptPath=(b:Binding,runId:string)=>`${VERIFICATION_PREFIX}/${b.client}/${b.sourceId}/receipts/${runId}.json`;
type Ref={runId:string;sha256:string};
type Outcome="unchanged"|"review_hold"|"transient";
export type Receipt={
 schema:"employee-cat-source-verification/v1";inventorySha256:string;activationId:string;allowlistSha256:string;
 binding:Binding;runId:string;observedAt:string;acceptedAt:string;method:"graph-metadata-exact-version-and-ancestry";
 observationSha256:string;outcome:Outcome;reasons:string[];previous:Ref|null;lastSuccessAt:string|null;held:boolean;signature:string;
};
export type Verification={checkedAt:string;held:boolean;status:Outcome|"original";fence:()=>Promise<boolean>};
const parse=(raw:PrivateRead)=>JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw.bytes)) as unknown;
const ref=(x:unknown):x is Ref=>isObject(x)&&exact(x,["runId","sha256"])&&generation(x.runId)&&sha(x.sha256);
function signature(x:Record<string,unknown>):string|null{
 const key=process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY;
 if(!key||key.length<32||key.length>256)return null;
 const unsigned={...x};delete unsigned.signature;
 return createHmac("sha256",key).update("employee-cat-source-verification/v1\n").update(JSON.stringify(unsigned)).digest("hex");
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
 const state=await load(b,store);
 return {checkedAt:state.value?.lastSuccessAt??current.manifest.verifiedAt,held:state.value?.held??false,status:state.value?.outcome??"original",
  fence:async()=>{
   const after=await store.read(headPath(b),1000);
   return state.raw?!!after&&after.etag===state.raw.etag&&after.bytes.equals(state.raw.bytes):after===null;
  }};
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
 const observed=Date.parse(x.observedAt);
 if(observed>now||now-observed>120000||observed<Date.parse(current.manifest.verifiedAt))throw Error("verification_time");
 const before=await load(b,store),observationSha256=hash(JSON.stringify(x));
 const duplicate=await store.read(receiptPath(b,x.runId),16000);
 if(duplicate){
  const r=parse(duplicate);
  if(!receipt(r,b)||r.observationSha256!==observationSha256||before.value?.runId!==x.runId)throw Error("verification_replay");
  return {outcome:r.outcome,reasons:r.reasons,held:r.held,checkedAt:r.lastSuccessAt,replayed:true};
 }
 if(before.value&&observed<=Date.parse(before.value.observedAt))throw Error("verification_order");
 const assessed=classifyObservation(b,x),held=!!before.value?.held||assessed.outcome==="review_hold";
 const outcome=held?"review_hold":assessed.outcome;
 const reasons=before.value?.held?["prior_review_hold"]:assessed.reasons;
 const previous=before.raw?parse(before.raw) as Ref:null;
 const value:Receipt={schema:"employee-cat-source-verification/v1",inventorySha256,activationId:a.activationId,allowlistSha256:reviewed.allowlistSha256,
 binding:b,runId:x.runId,observedAt:x.observedAt,acceptedAt:new Date(now).toISOString(),method:"graph-metadata-exact-version-and-ancestry",
 observationSha256,outcome,reasons,previous,lastSuccessAt:!held&&outcome==="unchanged"?x.observedAt:before.value?.lastSuccessAt??null,held,signature:""};
 value.signature=signature(value)!;
 const bytes=encode(value);
 // Immutable first, conditional head last. Any ambiguous write or CAS conflict
 // stops; an orphan must be reconciled, never blindly replayed.
 await store.write(receiptPath(b,x.runId),bytes,null);
 const latest=await store.read(headPath(b),1000);
 if(before.raw?(!latest||latest.etag!==before.raw.etag||!latest.bytes.equals(before.raw.bytes)):latest!==null)throw Error("verification_race");
 if(Date.now()-observed>120000)throw Error("verification_deadline");
 if(!await stillCurrent(x.client,current,store))throw Error("verification_corpus_changed");
 await store.write(headPath(b),encode({runId:x.runId,sha256:hash(bytes)}),before.raw?.etag??null);
 return {outcome,reasons,held,checkedAt:value.lastSuccessAt,replayed:false};
}
