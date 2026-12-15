import { hostedPage } from "@/lib/campaign-platform/hosting-runtime.server";
import { routingPolicy, classifyHost, MARKER } from "@/lib/campaign-platform/hosting-routing.cjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
async function deliver(req: Request) {
  const policy = routingPolicy();
  if (!policy || classifyHost(req.headers.get("host"), policy) !== "campaign" || req.headers.get(MARKER) !== "/")
    return new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
  // Middleware overwrites the marker and denies direct/internal path access.
  // It is a routing context, not a secret or an independent authority.
  // Next may use an internal origin in req.url after rewriting. Authority is
  // the already classified canonical direct Host, never a forwarded selector.
  const url = new URL(`https://${req.headers.get("host")}/`);
  return hostedPage(new Request(url, { method: req.method, headers: req.headers }));
}
export const GET = deliver;
export const HEAD = deliver;
const refuse = () => new Response(null, { status: 404, headers: { "cache-control": "no-store" } });
export const POST = refuse;
export const PUT = refuse;
export const PATCH = refuse;
export const DELETE = refuse;
export const OPTIONS = refuse;
