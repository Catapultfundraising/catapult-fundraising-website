import "server-only";
import { hostingApprovalValid, type HostingApproval, type HostingRuntime } from "./hosting-authority";

const headers = {
  "cache-control": "no-store", "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer", "content-type": "text/html; charset=utf-8",
  "content-security-policy": "default-src 'none'; img-src data: https:; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const deny = () => new Response(null, { status: 404, headers });
/** Native Web interface for an isolated campaign-host routing boundary.
 * No route, middleware marker, backend URL or authority is installed here.
 * A separately reviewed ingress must supply the authoritative direct Host.
 * Unknown hosts and every non-root path terminate here without app fallback. */
export function createHostingNextHandler(options: {
  directHostTrusted?: boolean;
  approval?: () => HostingApproval | null;
  runtime?: () => HostingRuntime;
  now?: () => number;
  read?: (command: { host: string; path: "/"; method: "GET" | "HEAD" }) => Promise<unknown>;
} = {}) {
  const trusted = options.directHostTrusted === true;
  const approval = options.approval ?? (() => null), runtime = options.runtime ?? (() => ({})), now = options.now ?? Date.now;
  return async (request: Request): Promise<Response> => {
    try {
      if (!trusted) return deny();
      const host = request.headers.get("host"), u = new URL(request.url);
      const a = structuredClone(approval());
      const binding = a && { id: a.claimId, host: a.host, tenantId: a.ref?.tenantId, campaignId: a.ref?.id, kind: a.ownership?.kind, at: a.verifiedAt };
      if (!a || !binding || !hostingApprovalValid(a, binding as Parameters<typeof hostingApprovalValid>[1], now(), "website", runtime()) ||
        host !== a.host || u.hostname !== host || u.port || u.username || u.password ||
        u.pathname !== "/" || u.search || u.hash || !["GET", "HEAD"].includes(request.method) ||
        request.headers.has("forwarded") || request.headers.has("x-original-host") || request.headers.has("x-host") ||
        request.headers.has("x-forwarded-host") && request.headers.get("x-forwarded-host") !== host ||
        !options.read) return deny();
      const result = await options.read({ host, path: "/", method: request.method as "GET" | "HEAD" });
      if (JSON.stringify(approval()) !== JSON.stringify(a) ||
        !hostingApprovalValid(a, binding as Parameters<typeof hostingApprovalValid>[1], now(), "website", runtime()) ||
        !result || typeof result !== "object" || Array.isArray(result) ||
        Object.keys(result).sort().join("|") !== "html|status") return deny();
      const r = result as { status: unknown; html: unknown };
      if (r.status !== 200 || (request.method === "HEAD" ? r.html !== null : typeof r.html !== "string")) return deny();
      return new Response(request.method === "HEAD" ? null : r.html as string, { status: 200, headers });
    } catch { return deny(); }
  };
}
