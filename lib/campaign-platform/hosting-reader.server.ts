import "server-only";
import { hostingRegistryRef, type AccessPort } from "./access-model";
import { hostingApprovalValid, parseHostingRegistry, type HostingApproval, type HostingRuntime } from "./hosting-authority";
import { parseServiceRegistry, servicesId } from "./services-model";

const headers = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "content-type": "text/html; charset=utf-8" };
const deny = () => ({ status: 404 as const, html: null, headers });
/** No route or runtime installer. Default denies BEFORE storage/configuration access.
 * This private adapter must only receive the host validated by the trusted deployment boundary.
 * It cannot accept arbitrary tenant/snapshot selectors or a forwarded host.
 */
export async function readHostingPublic(request: { host: string; path: string; method: string; forwardedHost?: string },
  port: Pick<AccessPort, "read">, options: {
    approval?: () => HostingApproval | null; runtime?: () => HostingRuntime; now?: () => number; side?: "website" | "backend";
  } = {}) {
  const now = options.now ?? (() => Date.now());
  const approval = options.approval ?? (() => null), runtime: () => HostingRuntime = options.runtime ?? (() => ({}));
  try {
    const selected = approval(), a = selected ? structuredClone(selected) : null, rt = runtime();
    const side = options.side ?? "website";
    if (!a || rt.environment !== "preview" ||
      rt.branch !== (side === "website" ? "campaign-platform-slice" : "feat/campaign-platform-store") ||
      rt.release !== (side === "website" ? a.websiteRelease : a.backendRelease) ||
      request.host !== a.host || request.path !== "/" || !["GET", "HEAD"].includes(request.method) ||
      request.forwardedHost !== undefined || !Number.isSafeInteger(now()) || now() < a.issuedAt || now() >= a.expiresAt) return deny();
    const raw = await port.read(hostingRegistryRef), r = parseHostingRegistry(raw), c = r.claims.find(c => c.host === request.host);
    if (!c || c.state !== "published" || !c.pointer || !c.grant || !c.verification ||
      !hostingApprovalValid(a, c, now(), side, runtime()) ||
      c.grant.id !== a.grantId || c.grant.issuedAt !== a.issuedAt || c.grant.expiresAt !== a.expiresAt ||
      c.grant.websiteRelease !== a.websiteRelease || c.grant.backendRelease !== a.backendRelease ||
      c.verification.proofRef !== a.proofRef || c.verification.by !== a.approvedBy || c.verification.at !== a.verifiedAt) return deny();
    const ref = { tenantId: c.tenantId, id: c.campaignId }, serviceRef = { tenantId: c.tenantId, id: servicesId(c.campaignId) };
    const serviceRaw = await port.read(serviceRef), services = parseServiceRegistry(serviceRaw, ref), reviews = services.websiteReviews;
    const q = reviews?.snapshots.find(q => q.id === c.pointer!.snapshotId);
    if (!q || q.sha256 !== c.pointer.sha256 || q.sourceDigest !== c.pointer.sourceDigest || reviews!.withdrawals.some(w => w.id === q.id)) return deny();
    // Revalidate both authoritative records and operator scope after awaited reads.
    if (await port.read(hostingRegistryRef) !== raw || await port.read(serviceRef) !== serviceRaw ||
      JSON.stringify(approval()) !== JSON.stringify(a) || !hostingApprovalValid(a, c, now(), side, runtime())) return deny();
    return { status: 200 as const, html: request.method === "HEAD" ? null : q.html, headers };
  } catch { return deny(); } // Never fall through to marketing, login, private APIs or private errors.
}
