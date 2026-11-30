import "server-only";
import {timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {currentSources,privateDocumentStore,type DocumentStore} from "./documents-store.server";
import {parseObservationRequest,recordObservation,revalidationEnabled,verificationStatus,bindings,beginCheck} from "./source-revalidation.server";
import {generation,isObject,exact} from "./documents";
import type {PortalClient} from "@/lib/portal-v2/clients";

const json=(x:object,status=200)=>NextResponse.json(x,{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
function authorized(req:NextRequest){
 const secret=process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY,header=req.headers.get("authorization");
 if(process.env.VERCEL_ENV!=="production"||!secret||secret.length<32||secret.length>256||!header)return false;
 const a=Buffer.from(header),b=Buffer.from(`Bearer ${secret}`);
 return a.length===b.length&&timingSafeEqual(a,b);
}
async function body(req:Request){
 if(!req.body)throw Error("body");
 const r=req.body.getReader(),parts:Uint8Array[]=[];let size=0;
 try{
  for(;;){const x=await r.read();if(x.done)break;size+=x.value.byteLength;if(size>32000){await r.cancel();throw Error("size");}parts.push(x.value);}
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(parts))) as unknown;
 }finally{r.releaseLock();}
}
/** Purpose-bound runner ingress only. PORTAL_WRITE_SECRET, staff sessions and
 * CRON_SECRET are intentionally not accepted. No runtime Graph credential. */
export function sourceRevalidationRoute(store:DocumentStore=privateDocumentStore){
 return {GET:async(req:NextRequest)=>{
  if(!authorized(req))return json({error:"Not authorized."},403);
  const q=req.nextUrl.searchParams,keys=Array.from(q.keys()),c=q.get("client"),runId=q.get("runId");
  if(keys.length<1||keys.length>2||new Set(keys).size!==keys.length||keys.some(k=>!["client","runId"].includes(k))||
   !bindings.some(b=>b.client===c)||(q.has("runId")&&!generation(runId))||req.body)return json({error:"Invalid fixed-source status request."},400);
  try{
   const current=await currentSources(c as PortalClient,store);
   if(!current)return json({error:"Sealed source binding is unavailable."},409);
   return json(await verificationStatus(c as PortalClient,runId,current,store));
  }catch{return json({error:"Read-only source reconciliation could not be verified. No state changed."},409);}
 },POST:async(req:NextRequest)=>{
  if(!authorized(req)||!revalidationEnabled())return json({error:"Source revalidation is disabled or not authorized."},403);
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return json({error:"JSON required."},400);
  try{
   const x=await body(req);
   if(isObject(x)&&x.action==="beginCheck"){
    if(!exact(x,["action","client","runId"])||!bindings.some(b=>b.client===x.client)||!generation(x.runId))return json({error:"Invalid fixed-source begin request."},400);
    const current=await currentSources(x.client as PortalClient,store);
    if(!current)return json({error:"Sealed source binding is unavailable."},409);
    return json(await beginCheck(x.client as PortalClient,x.runId,current,store));
   }
   if(!parseObservationRequest(x))return json({error:"Invalid fixed-inventory observation."},400);
   const current=await currentSources(x.client,store);
   if(!current)return json({error:"Sealed source binding is unavailable."},409);
   const result=await recordObservation(x,current,store);
   return json({client:x.client,...result});
  }catch{return json({error:"Revalidation refused or write outcome unconfirmed. Reconcile receipt and head read-only; do not retry automatically."},409);}
 }};
}
