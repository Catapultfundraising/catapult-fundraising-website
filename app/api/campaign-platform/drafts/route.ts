import { AccessError } from "@/lib/campaign-platform/access-model";
import { DraftGenerationError } from "@/lib/campaign-platform/narrative";
import { NextResponse } from "next/server";
import { currentSession, getStore } from "@/lib/campaign-platform/server";
import { accessFailure, sameOriginJson } from "@/lib/campaign-platform/access-http";
import { complete } from "@/lib/campaign-platform/ai-complete";
import { createNarrativeDraft } from "@/lib/campaign-platform/draft-service";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(req: Request) {
  const actor = await currentSession();
  if (!actor) return NextResponse.json({ error: "Sign in to draft campaign materials." }, { status: 401, headers: { "cache-control": "no-store" } });
  if (!sameOriginJson(req)) return NextResponse.json({ error: "Same-origin JSON required." }, { status: 400 });
  const raw = await req.text();
  if (raw.length > 26000) return NextResponse.json({ error: "Draft request is too large." }, { status: 400 });
  let body; try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    const draft = await createNarrativeDraft(await getStore(), actor, body, (system, session, ref, factIds) => complete(system, [{ role: "user", content: "Organize the supplied facts into the requested paragraph draft. Return the JSON only." }], session, ref, 2400, factIds));
    return NextResponse.json({ draft, ai: true }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof AccessError) return accessFailure(e);
    const code = e instanceof DraftGenerationError ? e.code : "unavailable";
    console.warn(JSON.stringify({ cpDraft: { stage: "failed", code } }));
    return NextResponse.json({ code, error: "AI could not produce a grounded draft. Your existing draft has not changed. Please try again or edit your material manually." }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
