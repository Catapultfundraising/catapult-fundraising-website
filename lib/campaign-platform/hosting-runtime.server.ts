import "server-only";
import { AccessError, type Principal } from "./access-model";
import type { HostingApproval, HostingCommand, HostingRuntime } from "./hosting-authority";
import { createHostingNextHandler } from "./hosting-next.server";
import { hostingAdminScopeValid, hostingScopeMatchesApproval, type HostingAdminScope } from "./hosting-admin-policy";

export type HostingWebsiteBinding = { scope: HostingAdminScope; approval: HostingApproval | null; backendUrl: string;
  ingress: { kind: "vercel-single-host-v1"; evidenceSha256: string } };
/** Routing quarantine and read/mutation authority are independent. Neither is
 * activated by this source. No caller may supply this binding. */
export const reviewedHostingWebsiteBinding = (): HostingWebsiteBinding | null => null;
const runtime = (): HostingRuntime => ({ environment: process.env.VERCEL_ENV, branch: process.env.VERCEL_GIT_COMMIT_REF, release: process.env.VERCEL_GIT_COMMIT_SHA });
export async function hostingBackendCall(action: "campaignHostedPage" | "campaignHosting", command: unknown, actor?: Principal, options: {
  binding?: () => HostingWebsiteBinding | null; runtime?: () => HostingRuntime; now?: () => number; fetch?: typeof fetch;
} = {}) {
  const get = options.binding ?? reviewedHostingWebsiteBinding, b = structuredClone(get()), rt = (options.runtime ?? runtime)(), now = options.now ?? Date.now;
  if (!b || !hostingAdminScopeValid(b.scope, "website", rt, now()) || !hostingScopeMatchesApproval(b.scope, b.approval))
    throw new AccessError("unavailable", "Public hosting is not enabled.");
  if (action === "campaignHosting" && (!actor || actor.email !== b.scope.actor.email || actor.tenantId !== b.scope.actor.tenantId))
    throw new AccessError("denied", "This account is outside the approved hosting scope.");
  const url = new URL(b.backendUrl);
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash ||
    url.pathname !== "/api/campaign-platform" ||
    url.hostname !== "catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app")
    throw new AccessError("unavailable", "Hosting connection is not configured.");
  const secret = process.env.PORTAL_WRITE_SECRET;
  if (!secret) throw new AccessError("unavailable", "Hosting connection is not configured.");
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const body = action === "campaignHostedPage" ? { action, command } : {
      action, actor: actor && { email: actor.email, tenantId: actor.tenantId }, command,
    };
    const response = await (options.fetch ?? fetch)(url, { method: "POST", cache: "no-store", redirect: "manual", signal: ctl.signal,
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" }, body: JSON.stringify(body) });
    const result = await response.json();
    const r = (options.runtime ?? runtime)();
    if (JSON.stringify(get()) !== JSON.stringify(b) || r.environment !== rt.environment || r.branch !== rt.branch || r.release !== rt.release ||
      !hostingAdminScopeValid(b.scope, "website", r, now())) throw new AccessError("unavailable", "Hosting approval changed. Reload before retrying.");
    if (!response.ok) throw new AccessError(response.status === 403 ? "denied" : response.status === 409 ? "conflict" : "unavailable",
      response.status >= 500 ? "Hosting outcome could not be confirmed. Reload history before retrying." : "Hosting operation was refused. Reload history.");
    return result;
  } finally { clearTimeout(timer); }
}
export function hostedPage(request: Request) {
  const captured = structuredClone(reviewedHostingWebsiteBinding());
  const unchanged = () => JSON.stringify(reviewedHostingWebsiteBinding()) === JSON.stringify(captured);
  return createHostingNextHandler({
    directHostTrusted: captured?.ingress?.kind === "vercel-single-host-v1" && /^[0-9a-f]{64}$/.test(captured.ingress.evidenceSha256),
    approval: () => captured && unchanged() && hostingAdminScopeValid(captured.scope, "website", runtime(), Date.now()) &&
      hostingScopeMatchesApproval(captured.scope, captured.approval) ? captured.approval : null, runtime,
    read: command => hostingBackendCall("campaignHostedPage", command),
  })(request);
}
export async function hostingAdmin(actor: Principal, command: HostingCommand | { op: "list"; ref: HostingCommand["ref"] }) {
  return hostingBackendCall("campaignHosting", command, actor);
}
