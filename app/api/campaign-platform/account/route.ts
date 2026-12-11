import { NextResponse } from "next/server";
import { getStore } from "@/lib/campaign-platform/server";
import { sameOriginAccountJson } from "@/lib/campaign-platform/account-request";
import { accessFailure } from "@/lib/campaign-platform/access-http";
import { requestAccountMail, accountMailEnabled } from "@/lib/campaign-platform/account-actions.server";
import { accountEmail } from "@/lib/campaign-platform/account-lifecycle";
export const dynamic = "force-dynamic";
const hits = new Map<string, { since: number; count: number }>();
export async function POST(req: Request) {
  if (!sameOriginAccountJson(req)) return NextResponse.json({ error: "Same-origin JSON required" }, { status: 403 });
  // A per-instance ingress brake supplements durable per-account cooldown/CAS.
  const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim(), now = Date.now();
  for (const [key, value] of hits) if (value.since + 3600_000 <= now) hits.delete(key);
  const prior = hits.get(ip);
  if (hits.size >= 10000 && !prior || prior && prior.count >= 20) return NextResponse.json({ error: "Too many account requests. Try again later." }, { status: 429 });
  hits.set(ip, { since: prior?.since ?? now, count: (prior?.count ?? 0) + 1 });
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== "object" || Array.isArray(b) || !["verify", "reset"].includes(b.purpose)) return NextResponse.json({ error: "Invalid account request" }, { status: 400 });
  try {
    const store = await getStore(), names = Object.keys(b).sort().join("|");
    if (b.op === "request" && names === "email|op|purpose") {
      if (!accountMailEnabled()) return NextResponse.json({ error: "Account email is not enabled yet." }, { status: 503 });
      if (typeof b.email !== "string") return NextResponse.json({ error: "Enter a valid account email." }, { status: 400 });
      const email = b.email.trim().toLowerCase();
      if (!accountEmail(email)) return NextResponse.json({ error: "Enter a valid account email." }, { status: 400 });
      await requestAccountMail(store, email, b.purpose);
      return NextResponse.json({ ok: true, message: "If this address is eligible, check your inbox for a private link. Wait a minute before requesting another." }, { headers: { "cache-control": "no-store" } });
    }
    if (b.op === "complete" && names === (b.purpose === "reset" ? "op|password|purpose|token" : "op|purpose|token") && typeof b.token === "string") {
      if (process.env.CP_ACCOUNT_SECURITY_ENABLED !== "true") return NextResponse.json({ error: "Account security is not enabled yet." }, { status: 503 });
      await store.account({ op: "consume", purpose: b.purpose, token: b.token, ...(b.purpose === "reset" ? { password: b.password } : {}) });
      return NextResponse.json({ ok: true, message: b.purpose === "reset" ? "Password changed. Sign in with your new password." : "Email verified. You can now sign in." }, { headers: { "cache-control": "no-store" } });
    }
    return NextResponse.json({ error: "Invalid account request" }, { status: 400 });
  } catch (e) { return accessFailure(e); }
}
