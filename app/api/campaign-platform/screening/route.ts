import { NextResponse } from "next/server";
import { currentSession, getStore } from "@/lib/campaign-platform/server";
import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
import { ScreeningCoordinator } from "@/lib/campaign-platform/screening-coordinator.server";
import { createScreeningExecution } from "@/lib/campaign-platform/screening-runtime.server";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
export async function POST(req:Request){
 const session=await currentSession();
 if(!session)return NextResponse.json({error:"Sign in required"},{status:401,headers:{"cache-control":"no-store"}});
 if(!sameOriginJson(req))return NextResponse.json({error:"Same-origin JSON required"},{status:400,headers:{"cache-control":"no-store"}});
 const b=await req.json().catch(()=>null);
 if(!b||!["list","prepare","submit","recover","review","bulkList","bulkPrepare","bulkPause","bulkConsent","bulkResume"].includes(b.op))return NextResponse.json({error:"Invalid screening request"},{status:400,headers:{"cache-control":"no-store"}});
 try{
  const store=await getStore(),execution=createScreeningExecution(store),a=execution.activation;
  // Other campaigns retain provider-free planning. Browser scope never selects
  // runtime authority, a provider key or the scheduler's executing principal.
  const coordinator=a&&session.email===a.actor.email&&session.tenantId===a.actor.tenantId&&
    b.ref?.id===a.ref.id&&b.ref?.tenantId===a.ref.tenantId?execution.coordinator:new ScreeningCoordinator(store);
  return NextResponse.json(await coordinator.execute(session,b.ref,b),
   {headers:{"cache-control":"no-store"}});}catch(e){return accessFailure(e);}
}
