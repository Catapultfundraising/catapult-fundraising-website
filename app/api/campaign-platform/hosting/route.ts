import { NextResponse } from "next/server";
import { currentSession, getStore } from "@/lib/campaign-platform/server";
import { sameOriginJson, accessFailure } from "@/lib/campaign-platform/access-http";
import { AccessError } from "@/lib/campaign-platform/access-model";
import { hostingAdmin, reviewedHostingWebsiteBinding } from "@/lib/campaign-platform/hosting-runtime.server";
import type { HostingCommand } from "@/lib/campaign-platform/hosting-authority";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
export async function POST(req: Request) {
  const session = await currentSession();
  if (!session) return reply({ error: "Sign in required" }, 401);
  if (!sameOriginJson(req)) return reply({ error: "Same-origin JSON required" }, 400);
  const c = await req.json().catch(() => null);
  if (!c || typeof c !== "object" || Array.isArray(c) || !["list","claim","publish","rollback","withdraw"].includes(c.op) ||
    !c.ref || typeof c.ref !== "object" || Object.keys(c.ref).sort().join("|") !== "id|tenantId" ||
    typeof c.ref.id !== "string" || typeof c.ref.tenantId !== "string") return reply({ error: "Choose an exact hosting operation." }, 400);
  try {
    // Current private access even for disabled status. No global registry leaks.
    const store = await getStore(), campaign = await store.getCampaign(session, c.ref.id, c.ref.tenantId);
    if (!campaign || campaign.access?.role !== "administrator") throw new AccessError("denied", "Campaign administrator access required.");
    const recheck = async () => {
      const current = await currentSession();
      if (!current || current.email !== session.email || current.tenantId !== session.tenantId ||
        current.credentialVersion !== session.credentialVersion) throw new AccessError("denied", "Session changed. Sign in again.");
      const checked = await store.getCampaign(current, c.ref.id, c.ref.tenantId);
      if (checked?.access?.role !== "administrator") throw new AccessError("denied", "Campaign administrator access required.");
    };
    await recheck();
    if (!reviewedHostingWebsiteBinding()) {
      if (c.op === "list" && Object.keys(c).sort().join("|") === "op|ref") return reply({ enabled: false, claims: [], receipts: [], revision: null });
      throw new AccessError("unavailable", "Public hosting is not enabled.");
    }
    const result = await hostingAdmin(session, c as HostingCommand);
    await recheck();
    return reply(result);
  } catch (error) { return accessFailure(error); }
}
