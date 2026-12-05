import { NextResponse } from "next/server";
import { currentSession } from "@/lib/campaign-platform/server";
import { sameOriginJson, accessFailure } from "@/lib/campaign-platform/access-http";
import { reviewedSurveyDeliveryApproval } from "@/lib/campaign-platform/survey-delivery-policy.server";
import { dispatchReviewedSurvey } from "@/lib/campaign-platform/survey-delivery.server";
import { boundedBody } from "@/lib/campaign-platform/bounded-body";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(req: Request) {
  const headers = { "cache-control": "no-store" };
  // Intentionally default disabled before session/store/config/provider access.
  if (!reviewedSurveyDeliveryApproval()) return NextResponse.json({ error: "Survey delivery is not currently approved. Check the saved request; an earlier dispatch may be unconfirmed. Do not resend." }, { status: 503, headers });
  if (!sameOriginJson(req) || Number(req.headers.get("content-length")) > 2048) return NextResponse.json({ error: "Invalid request" }, { status: 400, headers });
  let b; try { b = JSON.parse(await boundedBody(req, 2048)); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400, headers }); }
  if (!b || Object.keys(b).sort().join("|") !== "confirmed|id|ref" || b.confirmed !== true)
    return NextResponse.json({ error: "Confirm the exact reviewed request" }, { status: 400, headers });
  const actor = await currentSession();
  if (!actor) return NextResponse.json({ error: "Sign in required" }, { status: 401, headers });
  try { return NextResponse.json(await dispatchReviewedSurvey(actor, b.ref, b.id), { headers }); }
  catch (e) { return accessFailure(e); }
}
