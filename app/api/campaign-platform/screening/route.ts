import { NextResponse } from "next/server";
import { currentSession, getStore } from "@/lib/campaign-platform/server";
import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
import { ScreeningCoordinator } from "@/lib/campaign-platform/screening-coordinator.server";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
export async function POST(req:Request){
 const session=await currentSession();
 if(!session)return NextResponse.json({error:"Sign in required"},{status:401,headers:{"cache-control":"no-store"}});
 if(!sameOriginJson(req))return NextResponse.json({error:"Same-origin JSON required"},{status:400,headers:{"cache-control":"no-store"}});
 // Deliberate code gate, NOT an environment variable to provision silently.
 // No provider/credential is configured, no paid/read operation approved.
 const configuration={enabled:false,allowPaidSubmission:false,allowStoredRead:false};
 const b=await req.json().catch(()=>null);
 if(!b||!["list","prepare","submit","recover","review","bulkList","bulkPrepare","bulkPause","bulkConsent","bulkResume"].includes(b.op))return NextResponse.json({error:"Invalid screening request"},{status:400,headers:{"cache-control":"no-store"}});
 try{return NextResponse.json(await new ScreeningCoordinator(await getStore(),configuration).execute(session,b.ref,b),
   {headers:{"cache-control":"no-store"}});}catch(e){return accessFailure(e);}
}
