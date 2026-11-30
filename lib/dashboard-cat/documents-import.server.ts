import "server-only";
import {timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {client,exact,generation,id,isObject,MAX_MANIFEST,MAX_DOCUMENT,parseManifest,parsePointer,parseSnapshot,sha} from "./documents";
import {decode,digest,manifestPath,pointerPath,sourcePath,privateDocumentStore,type DocumentStore} from "./documents-store.server";
const MAX_IMPORT=1_000_000;
async function body(req:Request){
 if(!req.body)throw Error("body");const r=req.body.getReader();const parts:Uint8Array[]=[];let n=0;
 try{for(;;){const x=await r.read();if(x.done)break;n+=x.value.byteLength;if(n>MAX_IMPORT){await r.cancel();throw Error("body");}parts.push(x.value);}return decode(Buffer.concat(parts));}finally{r.releaseLock();}
}
const encoded=(x:unknown)=>Buffer.from(JSON.stringify(x),"utf8");
const json=(x:object,status=200)=>NextResponse.json(x,{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
function authorized(req:NextRequest){
 if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feat/employee-dashboard-cat")return false;
 const secret=process.env.PORTAL_WRITE_SECRET,header=req.headers.get("authorization");
 if(!secret||!header)return false;const a=Buffer.from(header),b=Buffer.from(`Bearer ${secret}`);
 return a.length===b.length&&timingSafeEqual(a,b);
}
/** Service-only, preview-only corpus ingress. Never called by Ask CAT.
 * The authorized workspace importer attests connector-read identity/ancestry. */
export function documentImportRoute(store:DocumentStore=privateDocumentStore){
 return {POST:async(req:NextRequest)=>{
  if(!authorized(req))return json({error:"Not authorized for preview source import."},403);
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return json({error:"JSON required."},400);
  try{
   const b=await body(req);
   if(!isObject(b)||!client(b.client))return json({error:"Invalid source import."},400);
   if(b.action==="status"){
    if(!exact(b,["action","client"]))return json({error:"Invalid source status request."},400);
    const old=await store.read(pointerPath(b.client),1000),p=old?parsePointer(decode(old.bytes),b.client):null;
    if(old&&!p)return json({error:"Invalid source pointer."},409);
    return json({client:b.client,generation:p?.generation??null,pointerDigest:old?digest(old.bytes):null,manifestSha256:p?.manifestSha256??null});
   }
   if(!generation(b.generation))return json({error:"Invalid source import."},400);
   const c=b.client,g=b.generation;
   if(b.action==="prepare"){
    if(!exact(b,["action","client","generation","manifest","expectedPointer"]))return json({error:"Invalid prepare."},400);
    const m=parseManifest(b.manifest,c),bytes=encoded(b.manifest);
    if(!m||m.generation!==g||bytes.length>MAX_MANIFEST||Date.parse(m.verifiedAt)>Date.now()||Date.now()-Date.parse(m.verifiedAt)>7*86400000||
     !(b.expectedPointer===null||sha(b.expectedPointer)))return json({error:"Invalid or stale manifest."},400);
    const old=await store.read(pointerPath(c),1000);
    if((old?digest(old.bytes):null)!==b.expectedPointer)return json({error:"Source pointer changed; review a new import."},409);
    await store.write(`${manifestPath(c,g)}.pending`,encoded({manifestSha256:digest(bytes),expectedPointer:b.expectedPointer}),null);
    await store.write(manifestPath(c,g),bytes,null);
    return json({prepared:true,client:c,generation:g,manifestSha256:digest(bytes)});
   }
   const pending=await store.read(`${manifestPath(c,g)}.pending`,1000),raw=await store.read(manifestPath(c,g),MAX_MANIFEST);
   if(!pending||!raw)return json({error:"Prepare this exact manifest first."},409);
   const expected=decode(pending.bytes),m=parseManifest(decode(raw.bytes),c);
   if(!isObject(expected)||!exact(expected,["manifestSha256","expectedPointer"])||digest(raw.bytes)!==expected.manifestSha256||!m||m.generation!==g)return json({error:"Invalid pending manifest."},409);
   if(b.action==="putChunks"){
    if(!exact(b,["action","client","generation","sourceId","snapshot"])||!id(b.sourceId))return json({error:"Invalid source payload."},400);
    const s=m.sources.find(x=>x.id===b.sourceId),doc=parseSnapshot(b.snapshot,c,g,b.sourceId),bytes=encoded(b.snapshot);
    if(!s||!doc||bytes.length>MAX_DOCUMENT||digest(bytes)!==s.payloadSha256)return json({error:"Source payload does not match admitted manifest."},400);
    await store.write(sourcePath(c,g,s.id),bytes,null);
    return json({stored:true,sourceId:s.id});
   }
   if(b.action==="publish"){
    if(!exact(b,["action","client","generation"]))return json({error:"Invalid publish."},400);
    if(Date.parse(m.verifiedAt)>Date.now()||Date.now()-Date.parse(m.verifiedAt)>7*86400000)return json({error:"Source verification expired."},409);
    let chars=0;
    for(const s of m.sources){
     const payload=await store.read(sourcePath(c,g,s.id),MAX_DOCUMENT);
     if(!payload||digest(payload.bytes)!==s.payloadSha256)return json({error:"Source chunks are incomplete."},409);
     const d=parseSnapshot(decode(payload.bytes),c,g,s.id);if(!d||(chars+=d.chunks.reduce((n,x)=>n+x.text.length,0))>1_000_000)return json({error:"Invalid corpus bounds."},400);
    }
    const old=await store.read(pointerPath(c),1000);
    if((old?digest(old.bytes):null)!==expected.expectedPointer)return json({error:"Source pointer changed; no publication."},409);
    if(old&&!parsePointer(decode(old.bytes),c))return json({error:"Invalid active pointer."},409);
    await store.write(pointerPath(c),encoded({client:c,generation:g,manifestSha256:digest(raw.bytes)}),old?.etag??null);
    return json({published:true,client:c,generation:g,sources:m.sources.length});
   }
   return json({error:"Unknown source import action."},400);
  }catch{return json({error:"Private source import failed or conflicted; no automatic retry. Inspect source metadata and current generation."},409);}
 }};
}
