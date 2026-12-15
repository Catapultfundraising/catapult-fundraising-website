import { NextResponse } from "next/server";
import { currentSession, getStore } from "@/lib/campaign-platform/server";
import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
import type { ServicesCommand } from "@/lib/campaign-platform/services-model";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(req: Request) {
  const session = await currentSession();
  if (!session) return NextResponse.json({ error: "Sign in required" }, { status: 401, headers: { "cache-control": "no-store" } });
  if (!sameOriginJson(req)) return NextResponse.json({ error: "Same-origin JSON required" }, { status: 400, headers: { "cache-control": "no-store" } });
  const b = await req.json().catch(() => null);
  // Email preparation is not dispatch. No sender/coordinator or provider is installed here.
  if (!b || !["list", "preparePir", "prepareSurvey", "prepareSurveyEmail", "cancel", "authorize"].includes(b.op))
    return NextResponse.json({ error: "Invalid service operation" }, { status: 400, headers: { "cache-control": "no-store" } });
  try { return NextResponse.json(await (await getStore()).services(session, b as ServicesCommand), { headers: { "cache-control": "no-store" } }); }
  catch (e) { return accessFailure(e); }
}
