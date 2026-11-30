import "server-only";
import {timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {currentSources,privateDocumentStore,type DocumentStore} from "./documents-store.server";
import {parseObservationRequest,recordObservation,revalidationEnabled} from "./source-revalidation.server";

const json=(x:object,status=200)=>NextResponse.json(x,{status,headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
function authorized(req:NextRequest){
 const secret=process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY,header=req.headers.get("authorization");
 if(!revalidationEnabled()||!secret||secret.length<32||secret.length>256||!header)return false;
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
 return {POST:async(req:NextRequest)=>{
  if(!authorized(req))return json({error:"Source revalidation is disabled or not authorized."},403);
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return json({error:"JSON required."},400);
  try{
   const x=await body(req);
   if(!parseObservationRequest(x))return json({error:"Invalid fixed-inventory observation."},400);
   const current=await currentSources(x.client,store);
   if(!current)return json({error:"Sealed source binding is unavailable."},409);
   const result=await recordObservation(x,current,store);
   return json({client:x.client,...result});
  }catch{return json({error:"Revalidation refused or write outcome unconfirmed. Reconcile receipt and head read-only; do not retry automatically."},409);}
 }};
}
