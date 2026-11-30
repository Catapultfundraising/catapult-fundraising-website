import "server-only";
import {timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {DOC_CLIENTS,client,exact,generation,id,isObject,MAX_MANIFEST,MAX_DOCUMENT,parseManifest,parsePointer,parseSnapshot} from "./documents";
import {decode,digest,manifestPath,pointerPath,sourcePath,privateDocumentStore,type DocumentStore} from "./documents-store.server";
import {productionActivation,productionAllowlistDigest,productionSealPath,productionWindowOpen,validProductionSeal} from "./production-documents.server";

const bytes=(x:unknown)=>Buffer.from(JSON.stringify(x),"utf8");
const json=(x:object,status=200)=>NextResponse.json(x,{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
async function body(req:Request){
 if(!req.body)throw Error("body");const r=req.body.getReader(),parts:Uint8Array[]=[];let n=0;
 try{for(;;){const x=await r.read();if(x.done)break;n+=x.value.byteLength;if(n>1_000_000){await r.cancel();throw Error("body");}parts.push(x.value);}return decode(Buffer.concat(parts));}finally{r.releaseLock();}
}
function authorized(req:NextRequest){
 const secret=process.env.PORTAL_WRITE_SECRET,header=req.headers.get("authorization");
 if(!secret||secret.length<24||!header)return false;
 const a=Buffer.from(header),b=Buffer.from(`Bearer ${secret}`);return a.length===b.length&&timingSafeEqual(a,b);
}
/** Separate production owner. Preview importer remains unchanged. No caller
 * lane/activation/allowlist selector; production configuration owns them. */
export function productionDocumentImportRoute(store:DocumentStore=privateDocumentStore){
 return {POST:async(req:NextRequest)=>{
  const a=productionActivation();
  if(!a||!authorized(req))return json({error:"Not authorized for production source admission."},403);
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return json({error:"JSON required."},400);
  const deadline=Date.now()+40_000;
  const inTime=()=>Date.now()<deadline;
  const unsealed=async()=>!await store.read(productionSealPath(a),1000);
  const mayWrite=async()=>{
   if(!inTime()||!productionWindowOpen(a))return false;
   const free=await unsealed();
   return free&&inTime()&&productionWindowOpen(a);
  };
  async function current(c:typeof DOC_CLIENTS[number]){
   const raw=await store.read(pointerPath(c),1000),p=raw?parsePointer(decode(raw.bytes),c):null;
   if(raw&&!p)throw Error("pointer");
   return {raw,p};
  }
  async function verifiedManifest(c:typeof DOC_CLIENTS[number]){
   const expected=a!.clients[c],raw=await store.read(manifestPath(c,expected.generation),MAX_MANIFEST);
   if(!raw||digest(raw.bytes)!==expected.manifestSha256)throw Error("manifest");
   const m=parseManifest(decode(raw.bytes),c);
   if(!m||m.generation!==expected.generation||Date.parse(m.verifiedAt)>Date.now()||Date.now()-Date.parse(m.verifiedAt)>7*86400000)throw Error("manifest");
   return m;
  }
  try{
   const b=await body(req);
   if(!isObject(b)||typeof b.action!=="string")return json({error:"Invalid production admission."},400);
   if(b.action==="status"){
    if(!exact(b,["action"]))return json({error:"Invalid status."},400);
    const seal=await store.read(productionSealPath(a),1000);
    if(seal&&!validProductionSeal(seal.bytes,a))return json({error:"Invalid activation seal."},409);
    const clients:Record<string,object>={};
    for(const c of DOC_CLIENTS){
     if(!inTime())throw Error("deadline");
     const {raw,p}=await current(c);
     clients[c]={generation:p?.generation??null,manifestSha256:p?.manifestSha256??null,pointerDigest:raw?digest(raw.bytes):null};
    }
    return json({activationId:a.activationId,sealed:!!seal,windowOpen:productionWindowOpen(a),clients});
   }
   if(!await mayWrite())return json({error:"Production admission window is closed, expired or sealed."},403);
   if(b.action==="seal"){
    if(!exact(b,["action"]))return json({error:"Invalid seal."},400);
    const before:Record<string,string>={};let chars=0;
    for(const c of DOC_CLIENTS){
     if(!inTime())throw Error("deadline");
     const {raw,p}=await current(c),expected=a.clients[c];
     if(!raw||!p||p.generation!==expected.generation||p.manifestSha256!==expected.manifestSha256)throw Error("incomplete");
     before[c]=digest(raw.bytes);const m=await verifiedManifest(c);
     for(const s of m.sources){
      if(!inTime())throw Error("deadline");
      const payload=await store.read(sourcePath(c,m.generation,s.id),MAX_DOCUMENT);
      if(!payload||digest(payload.bytes)!==s.payloadSha256)throw Error("payload");
      const d=parseSnapshot(decode(payload.bytes),c,m.generation,s.id);
      if(!d||(chars+=d.chunks.reduce((n,x)=>n+x.text.length,0))>1_000_000)throw Error("payload");
     }
    }
    // Re-read all pointers after the bounded complete verification.
    for(const c of DOC_CLIENTS){const {raw}=await current(c);if(!raw||digest(raw.bytes)!==before[c])throw Error("changed");}
    if(!await mayWrite())return json({error:"Activation window closed or another seal won."},409);
    const sealedAt=new Date(Date.now()).toISOString();
    const sealBytes=bytes({activationId:a.activationId,allowlistSha256:productionAllowlistDigest(a),sealedAt});
    if(!validProductionSeal(sealBytes,a)||!inTime()||!productionWindowOpen(a))return json({error:"Activation window expired before sealing."},409);
    await store.write(productionSealPath(a),sealBytes,null);
    return json({sealed:true,activationId:a.activationId,sealedAt});
   }
   if(!client(b.client)||!generation(b.generation)||b.generation!==a.clients[b.client].generation)return json({error:"Generation not allowlisted."},400);
   const c=b.client,g=b.generation,expected=a.clients[c];
   if(b.action==="prepare"){
    if(!exact(b,["action","client","generation","manifest","expectedPointer"])||b.expectedPointer!==null)return json({error:"First admission requires an empty pointer."},400);
    const m=parseManifest(b.manifest,c),raw=bytes(b.manifest);
    if(!m||m.generation!==g||raw.length>MAX_MANIFEST||digest(raw)!==expected.manifestSha256||Date.parse(m.verifiedAt)>Date.now()||Date.now()-Date.parse(m.verifiedAt)>7*86400000)return json({error:"Manifest not allowlisted or fresh."},400);
    if((await current(c)).raw)return json({error:"Production pointer is not empty; separate replacement review required."},409);
    if(!await mayWrite())throw Error("closed");
    await store.write(`${manifestPath(c,g)}.pending`,bytes({manifestSha256:expected.manifestSha256,expectedPointer:null}),null);
    if(!await mayWrite())throw Error("closed");
    await store.write(manifestPath(c,g),raw,null);
    return json({prepared:true,client:c,generation:g,manifestSha256:expected.manifestSha256});
   }
   const pending=await store.read(`${manifestPath(c,g)}.pending`,1000),m=await verifiedManifest(c);
   if(!pending)return json({error:"Prepare this manifest first."},409);
   const p=decode(pending.bytes);
   if(!isObject(p)||!exact(p,["manifestSha256","expectedPointer"])||p.manifestSha256!==expected.manifestSha256||p.expectedPointer!==null)throw Error("pending");
   if(b.action==="putChunks"){
    if(!exact(b,["action","client","generation","sourceId","snapshot"])||!id(b.sourceId))return json({error:"Invalid source payload."},400);
    const s=m.sources.find(s=>s.id===b.sourceId),d=parseSnapshot(b.snapshot,c,g,b.sourceId),raw=bytes(b.snapshot);
    if(!s||!d||raw.length>MAX_DOCUMENT||digest(raw)!==s.payloadSha256)return json({error:"Payload not allowlisted."},400);
    if(!await mayWrite())throw Error("closed");
    await store.write(sourcePath(c,g,s.id),raw,null);
    return json({stored:true,sourceId:s.id});
   }
   if(b.action==="publish"){
    if(!exact(b,["action","client","generation"]))return json({error:"Invalid publish."},400);
    let chars=0;
    for(const s of m.sources){
     if(!inTime())throw Error("deadline");
     const raw=await store.read(sourcePath(c,g,s.id),MAX_DOCUMENT);
     if(!raw||digest(raw.bytes)!==s.payloadSha256)throw Error("payload");
     const d=parseSnapshot(decode(raw.bytes),c,g,s.id);
     if(!d||(chars+=d.chunks.reduce((n,x)=>n+x.text.length,0))>1_000_000)throw Error("payload");
    }
    if((await current(c)).raw)return json({error:"Pointer changed; no overwrite."},409);
    if(!await mayWrite())throw Error("closed");
    await store.write(pointerPath(c),bytes({client:c,generation:g,manifestSha256:expected.manifestSha256}),null);
    return json({published:true,client:c,generation:g,sources:m.sources.length});
   }
   return json({error:"Unknown production admission action."},400);
  }catch{return json({error:"Production admission failed, expired or conflicted. No automatic retry; inspect read-only status."},409);}
 }};
}
