import { NextResponse } from "next/server";
import { getStore, currentSession } from "@/lib/campaign-platform/server";
import { accessFailure } from "@/lib/campaign-platform/access-http";
import type { AccessCommand } from "@/lib/campaign-platform/access-command";
import { accountMailEnabled, inviteAccountMail } from "@/lib/campaign-platform/account-actions.server";
import { sameOriginAccountJson } from "@/lib/campaign-platform/account-request";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
 const s=await currentSession();if(!s)return NextResponse.json({error:"Sign in required"},{status:401});
 if(!sameOriginAccountJson(req))return NextResponse.json({error:"Same-origin JSON required"},{status:400});
 const b=await req.json().catch(()=>null) as AccessCommand|null;
 // Campaign bodies are only accepted at the dedicated campaign route; actor always comes from the cookie.
 if(!b||!["check","team","invite","inviteEmail","redeem","member","revoke"].includes(b.op))return NextResponse.json({error:"Invalid access request"},{status:400});
 try {
 if(b.op==="inviteEmail"){
   if(!accountMailEnabled())return NextResponse.json({error:"Invitation email is not enabled yet."},{status:503});
   if(typeof b.email!=="string"||!b.ref||!["administrator","staff","viewer"].includes(b.role as string))return NextResponse.json({error:"Choose a valid email and role."},{status:400});
   return NextResponse.json(await inviteAccountMail(await getStore(),s,b.ref,b.email.trim().toLowerCase(),b.role!),{headers:{"cache-control":"no-store"}});
 }
 return NextResponse.json(await(await getStore()).access(s,b),{headers:{"cache-control":"no-store"}});}catch(e){return accessFailure(e);}
}
