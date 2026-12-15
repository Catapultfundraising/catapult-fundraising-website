import { NextResponse } from "next/server";
import { currentSession } from "@/lib/campaign-platform/server";
import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
import { AccessError } from "@/lib/campaign-platform/access-model";
import { reviewedCheckoutApproval, checkoutCommandGate } from "@/lib/campaign-platform/checkout-policy.server";
import { operationGate } from "@/lib/campaign-platform/operation-policy";
import { boundedBody } from "@/lib/campaign-platform/bounded-body";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(req: Request) {
  const headers = { "cache-control": "no-store" }, source = reviewedCheckoutApproval(), a = source ? structuredClone(source) : null;
  if (!a) return NextResponse.json({ error: "Test checkout is currently unavailable. Check the original saved request; an earlier test session or payment may be unconfirmed. No live paid access is granted." }, { status: 503, headers });
  if (!sameOriginJson(req)) return NextResponse.json({ error: "Same-origin JSON required" }, { status: 400, headers });
  let command;
  try { command = JSON.parse(await boundedBody(req, 2048)); } catch { return NextResponse.json({ error: "Invalid test checkout request" }, { status: 400, headers }); }
  const actor = await currentSession();
  if (!actor) return NextResponse.json({ error: "Sign in required" }, { status: 401, headers });
  const gate = () => {
    operationGate(a, "checkout-test", "website", actor, command?.ref, { environment: process.env.VERCEL_ENV,
      branch: process.env.VERCEL_GIT_COMMIT_REF, release: process.env.VERCEL_GIT_COMMIT_SHA, origin: new URL(req.url).origin }, Date.now());
    if (JSON.stringify(a) !== JSON.stringify(reviewedCheckoutApproval())) throw new AccessError("denied", "Test checkout approval changed.");
  };
  try {
    gate(); checkoutCommandGate(a,command);
    const secret = process.env.PORTAL_WRITE_SECRET;
    if (!secret) throw new AccessError("unavailable", "Test store transport unavailable.");
    const r = await fetch(`${a.backendOrigin}/api/campaign-platform`, { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(45000),
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
      body: JSON.stringify({ action: "campaignTestCheckout", actor, command }) });
    gate();
    const j = await r.json(); gate();
    const current = await currentSession(); gate();
    if (!current || current.email !== actor.email || current.tenantId !== actor.tenantId) throw new AccessError("denied", "Sign in again.");
    return NextResponse.json(j, { status: r.status, headers });
  } catch (e) { return accessFailure(e); }
}
