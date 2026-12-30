import { NextResponse } from "next/server";
import { currentSession, getStore } from "@/lib/campaign-platform/server";
import { sameOriginJson, accessFailure } from "@/lib/campaign-platform/access-http";
import { AccessError } from "@/lib/campaign-platform/access-model";
import { renderSavedWebsite } from "@/lib/campaign-platform/website-review.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (b: unknown, status = 200) => NextResponse.json(b, { status, headers: { "cache-control": "no-store" } });
const exact = (b: object, fields: string[]) => Object.keys(b).sort().join("|") === fields.slice().sort().join("|");
/** Private source-review API only. Private publish rehearsal only; no public reader or operational publish operation. */
export async function POST(req: Request) {
  const session = await currentSession();
  if (!session) return reply({ error: "Sign in required" }, 401);
  if (!sameOriginJson(req)) return reply({ error: "Same-origin JSON required" }, 400);
  const b = await req.json().catch(() => null);
  const fields = { requestAddress: ["op", "ref", "kind", "value", "requestId", "expectedRevision"],
    rehearse: ["op", "ref", "id", "sha256", "sourceDigest", "addressRequestId", "requestId", "expectedRevision", "confirmed"], preview: ["op", "ref"], list: ["op", "ref"],
    create: ["op", "ref", "sourceDigest", "sha256", "requestId", "expectedRevision", "confirmed"],
    withdraw: ["op", "ref", "id", "sha256", "reason", "expectedRevision"] };
  if (!b || typeof b !== "object" || typeof b.op !== "string" || !Object.prototype.hasOwnProperty.call(fields, b.op) || !exact(b, fields[b.op as keyof typeof fields]) ||
    !b.ref || typeof b.ref !== "object" || !exact(b.ref, ["tenantId", "id"]) || typeof b.ref.tenantId !== "string" || typeof b.ref.id !== "string")
    return reply({ error: "Invalid private website review operation or fields" }, 400);
  try {
    const store = await getStore();
    const recheck = async () => {
      const current = await currentSession();
      if (!current || current.email !== session.email || current.tenantId !== session.tenantId)
        throw new AccessError("denied", "Session changed. Sign in again.");
    };
    if (b.op === "requestAddress" || b.op === "rehearse") {
      await recheck();
      const out = await store.services(session, b.op === "requestAddress" ? {
        op: "requestWebsiteAddress", ref: b.ref, kind: b.kind, value: b.value, requestId: b.requestId, expectedRevision: b.expectedRevision,
      } : { op: "rehearseWebsitePublication", ref: b.ref, id: b.id, sha256: b.sha256, sourceDigest: b.sourceDigest,
        addressRequestId: b.addressRequestId, requestId: b.requestId, expectedRevision: b.expectedRevision, confirmed: b.confirmed });
      await recheck(); return reply(out);
    }
    if (b.op === "list" || b.op === "withdraw") {
      await recheck();
      const out = await store.services(session, b.op === "list" ? { op: "listWebsiteReviews", ref: b.ref } : {
        op: "withdrawWebsiteReview", ref: b.ref, id: b.id, sha256: b.sha256, reason: b.reason, expectedRevision: b.expectedRevision,
      });
      await recheck(); return reply(out);
    }
    const campaign = await store.getCampaign(session, b.ref?.id, b.ref?.tenantId);
    if (!campaign || campaign.access?.role !== "administrator") throw new AccessError("denied", "Campaign administrator access required.");
    await recheck();
    const rendered = renderSavedWebsite(campaign);
    if (b.op === "preview") {
      // Revalidates role after rendering and binds the returned private history revision.
      const history = await store.services(session, { op: "listWebsiteReviews", ref: b.ref }) as { revision: number; sourceDigest: string };
      if (history.sourceDigest !== rendered.sourceDigest) throw new AccessError("conflict", "Saved campaign changed. Review again.");
      await recheck();
      return reply({ ...rendered, revision: history.revision, privateOnly: true, notice: "Private review only. Not hosted or published. Render preview HTML only in a sandbox without scripts." });
    }
    if (b.sourceDigest !== rendered.sourceDigest || b.sha256 !== rendered.artifact.sha256)
      throw new AccessError("conflict", "The saved page differs from the reviewed preview. Review again.");
    await recheck();
    const out = await store.services(session, { op: "reviewWebsiteSnapshot", ref: b.ref, ...rendered,
      requestId: b.requestId, expectedRevision: b.expectedRevision, confirmed: b.confirmed });
    await recheck(); return reply(out);
  } catch (e) { return accessFailure(e); }
}
