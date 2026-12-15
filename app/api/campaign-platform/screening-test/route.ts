import { NextResponse } from "next/server";
import { currentSession,getStore } from "@/lib/campaign-platform/server";
import { sameOriginJson,accessFailure } from "@/lib/campaign-platform/access-http";
import { requireTestScope,requireTestRelease } from "@/lib/campaign-platform/screening-test-policy";
import { reviewedScreeningTestScope,reviewedTestOperations,previewReleaseIdentity } from "@/lib/campaign-platform/screening-test-config.server";
import { CappedScreeningCoordinator,createApprovedTestProvider } from "@/lib/campaign-platform/capped-screening.server";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
export async function POST(req:Request){
 const session=await currentSession(),headers={"cache-control":"no-store"};
 if(!session)return NextResponse.json({error:"Sign in required"},{status:401,headers});
 if(!sameOriginJson(req))return NextResponse.json({error:"Same-origin JSON required"},{status:400,headers});
 const b=await req.json().catch(()=>null);
 if(!b||Object.keys(b).join("|")!=="op"||!["status","submit","recover"].includes(b.op))
  return NextResponse.json({error:"Only a named bounded test operation is accepted; no campaign/configuration input."},{status:400,headers});
 try{
  const scope=requireTestScope(reviewedScreeningTestScope(),Date.now(),session,undefined,b.op==="status");
  requireTestRelease(scope,"website",previewReleaseIdentity());
  const gates=reviewedTestOperations();
  const provider=b.op==="status"?undefined:createApprovedTestProvider(scope,{runtime:previewReleaseIdentity,...gates});
  return NextResponse.json(await new CappedScreeningCoordinator(await getStore(),scope,{runtime:previewReleaseIdentity,...gates,provider}).execute(session,b.op),{headers});
 }catch(error){return accessFailure(error);}
}
