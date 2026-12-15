import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getStore, COOKIE } from "@/lib/campaign-platform/server";
import { sameOriginAccountJson } from "@/lib/campaign-platform/account-request";
import { accountMailEnabled, requestAccountMail } from "@/lib/campaign-platform/account-actions.server";
import { accountEmail } from "@/lib/campaign-platform/account-lifecycle";
import { reviewedAccountMailApproval } from "@/lib/campaign-platform/account-mail-policy";
export const dynamic = "force-dynamic";
// Tenant identity is always generated here. No membership or session before mailbox proof.
const hits = new Map<string, number[]>();
export async function POST(req: Request) {
  if (!sameOriginAccountJson(req)) return NextResponse.json({ error: "Same-origin JSON required" }, { status: 403 });
  if (!accountMailEnabled()) return NextResponse.json({ error: "New account email verification is not enabled yet." }, { status: 503 });
  const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim(), now = Date.now();
  for (const [key, times] of hits) if (!times.some(t => now - t < 3600_000)) hits.delete(key);
  const recent = (hits.get(ip) ?? []).filter(t => now - t < 3600_000);
  if (recent.length >= 5 || hits.size >= 10000 && !hits.has(ip)) return NextResponse.json({ error: "Too many sign-ups from this network. Try again later." }, { status: 429 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b.email !== "string" || typeof b.password !== "string" || b.website) return NextResponse.json({ error: "Could not create account" }, { status: 400 });
  const email = b.email.trim().toLowerCase(), password = b.password;
  if (!accountEmail(email)) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  if (password.length < 10 || password.length > 200) return NextResponse.json({ error: "Password must be 10 to 200 characters" }, { status: 400 });
  if (!reviewedAccountMailApproval("website")?.recipients.includes(email)) return NextResponse.json({ error: "Account testing is not enabled for this address." }, { status: 503 });
  recent.push(now); hits.set(ip, recent);
  const store = await getStore(), tenantId = `t-${randomBytes(12).toString("hex")}`;
  try { await store.createAccount(email, password, tenantId); }
  catch { return NextResponse.json({ error: "Could not create account. If you already registered, use account help to verify your email or reset your password." }, { status: 400 }); }
  let message = "Account created. Check your inbox to verify your email, then sign in.";
  try { await requestAccountMail(store, email, "verify"); }
  catch { message = "Account created. Email acceptance is unconfirmed. Check your inbox or use account help to request verification."; }
  const response = NextResponse.json({ ok: true, pendingVerification: true, message }, { headers: { "cache-control": "no-store" } });
  response.cookies.delete(COOKIE);
  return response;
}
