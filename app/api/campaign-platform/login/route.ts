import { NextResponse } from "next/server";
import { getStore, secret, COOKIE, currentSession } from "@/lib/campaign-platform/server";
import { signSession } from "@/lib/campaign-platform/store";

import { sameOriginAccountJson, sameOriginAccountRequest } from "@/lib/campaign-platform/account-request";

export const dynamic = "force-dynamic";
export async function GET() { const s = await currentSession(); return NextResponse.json({ email: s?.email ?? null }); }
export async function POST(req: Request) {
  if(!sameOriginAccountJson(req))return NextResponse.json({error:"Same-origin JSON required"},{status:403});
  const b = await req.json().catch(() => ({}));
  let s;
  try { s = await (await getStore()).verify(String(b.email ?? ""), String(b.password ?? "")); }
  catch { return NextResponse.json({ error: "Could not sign in. If your password is correct, use account help to verify your email or reset your password." }, { status: 503 }); }
  if (!s) return NextResponse.json({ error: "Email or password not recognized" }, { status: 401 });
  const res = NextResponse.json({ email: s.email });
  res.cookies.set(COOKIE, signSession(s, secret()), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 12 * 3600 });
  return res;
}
export async function DELETE(req: Request) { if(!sameOriginAccountRequest(req))return NextResponse.json({error:"Same-origin request required"},{status:403}); const res = NextResponse.json({ ok: true }); res.cookies.delete(COOKIE); return res; }
