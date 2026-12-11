import { NextResponse } from "next/server";
import { currentSession } from "@/lib/campaign-platform/server";
import { sameOriginJson, accessFailure } from "@/lib/campaign-platform/access-http";
import { boundedBody } from "@/lib/campaign-platform/bounded-body";
import { reviewedSubscriptionApproval } from "@/lib/campaign-platform/subscription-policy.server";
import { forwardSubscription } from "@/lib/campaign-platform/subscription-forward.server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export async function POST(req:Request) {
  const headers={"cache-control":"no-store"};
  if(!reviewedSubscriptionApproval())return NextResponse.json({error:"Subscription TEST checkout is disabled."},{status:503,headers});
  if(!sameOriginJson(req))return NextResponse.json({error:"Same-origin JSON required."},{status:400,headers});
  try {
    const command=JSON.parse(await boundedBody(req,2048)),actor=await currentSession();
    const result=await forwardSubscription(command,{actor,current:currentSession,secret:()=>process.env.PORTAL_WRITE_SECRET,
      runtime:{environment:process.env.VERCEL_ENV,branch:process.env.VERCEL_GIT_COMMIT_REF,release:process.env.VERCEL_GIT_COMMIT_SHA,origin:new URL(req.url).origin}});
    return NextResponse.json(result.result,{status:result.status,headers});
  }catch(e){return accessFailure(e);}
}
