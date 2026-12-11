import { NextResponse } from "next/server";
import { currentSession } from "@/lib/campaign-platform/server";
import { sameOriginJson,accessFailure } from "@/lib/campaign-platform/access-http";
import { boundedBody } from "@/lib/campaign-platform/bounded-body";
import { reviewedTrainingApproval } from "@/lib/campaign-platform/training-policy.server";
import { forwardTraining } from "@/lib/campaign-platform/training-forward.server";
export const runtime="nodejs",dynamic="force-dynamic",maxDuration=60;
export async function POST(req:Request){const headers={"cache-control":"no-store"};
 if(!reviewedTrainingApproval())return NextResponse.json({error:"Training TEST purchase disabled."},{status:503,headers});
 if(!sameOriginJson(req))return NextResponse.json({error:"Same-origin JSON required."},{status:400,headers});
 try{const command=JSON.parse(await boundedBody(req,2048)),actor=await currentSession();if(!actor)return NextResponse.json({error:"Sign in required."},{status:401,headers});
 const r=await forwardTraining(command,{actor,current:currentSession,runtime:()=>({environment:process.env.VERCEL_ENV,branch:process.env.VERCEL_GIT_COMMIT_REF,release:process.env.VERCEL_GIT_COMMIT_SHA,origin:new URL(req.url).origin})});
 return NextResponse.json(r.result,{status:r.status,headers});}catch(e){return accessFailure(e);}}
