import { NextResponse } from "next/server";
import { getStore, currentSession } from "@/lib/campaign-platform/server";
import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
import type { AccessCommand } from "@/lib/campaign-platform/access-command";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
 const s=await currentSession();if(!s)return NextResponse.json({error:"Sign in required"},{status:401});
 if(!sameOriginJson(req))return NextResponse.json({error:"Same-origin JSON required"},{status:400});
 const b=await req.json().catch(()=>null) as AccessCommand|null;
 // Campaign bodies are only accepted at the dedicated campaign route; actor always comes from the cookie.
 if(!b||!["check","team","invite","redeem","member","revoke"].includes(b.op))return NextResponse.json({error:"Invalid access request"},{status:400});
 try {return NextResponse.json(await(await getStore()).access(s,b),{headers:{"cache-control":"no-store"}});}catch(e){return accessFailure(e);}
}
