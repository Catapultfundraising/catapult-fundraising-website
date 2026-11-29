import { NextResponse } from "next/server";
import { getStore, currentSession } from "@/lib/campaign-platform/server";
import { campaignSizeError } from "@/lib/campaign-platform/onboarding";
import { validCampaignId } from "@/lib/campaign-platform/access-model";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
export const dynamic = "force-dynamic";
export async function GET() {
 const s=await currentSession();if(!s)return NextResponse.json({error:"Sign in required"},{status:401});
 try {return NextResponse.json({campaigns:await(await getStore()).listCampaigns(s)},{headers:{"cache-control":"no-store"}});}catch(e){return accessFailure(e);}
}
export async function POST(req: Request) {
 const s=await currentSession();if(!s)return NextResponse.json({error:"Sign in required"},{status:401});
 if(!sameOriginJson(req))return NextResponse.json({error:"Same-origin JSON required"},{status:400});
 const c=await req.json().catch(()=>null) as TenantRecord|null;
 if(!c||!validCampaignId(c.id)||typeof c.name!=="string"||!Array.isArray(c.gifts))return NextResponse.json({error:"Invalid campaign"},{status:400});
 const sizeError=campaignSizeError(c);if(sizeError)return NextResponse.json({error:sizeError},{status:413});
 try {await(await getStore()).saveCampaign(s,c);return NextResponse.json({ok:true,tenantId:c.access?.tenantId??s.tenantId},{headers:{"cache-control":"no-store"}});}catch(e){return accessFailure(e);}
}
