import { sameOriginJson } from "./access-http";

/** Prepare only a bodyless comparison request, never read or alter the incoming body.
 * Missing/falsy Origin retains sameOriginJson's server-caller compatibility.
 * A supplied Origin uses the original HTTP(S) scheme and complete actual Host
 * authority, not forwarded headers, Origin itself, or an internal listener port.
 */
function comparisonRequest(req: Request, originOnly: boolean): Request | null {
  try {
    const headers = new Headers(req.headers);
    if (originOnly) headers.set("content-type", "application/json");
    let url = req.url;
    if (headers.get("origin")) {
      const original = new URL(url);
      if (original.protocol !== "http:" && original.protocol !== "https:") return null;
      const host = headers.get("host");
      if (host) {
        // Retain the shared lexical restriction, then reject incomplete/ambiguous
        // authorities rather than relying on URL.host's forgiving setter.
        if (!/^[a-z0-9.[\]:-]+$/i.test(host)) return null;
        if (!/^(?:\[[a-f0-9:.]+\]|[a-z0-9.-]+)(?::[0-9]{1,5})?$/i.test(host)) return null;
        const target = new URL(`${original.protocol}//${host}/`);
        if (!target.hostname || target.username || target.password ||
            target.pathname !== "/" || target.search || target.hash) return null;
        url = target.href;
      }
    }
    return new Request(url, { headers });
  } catch {
    return null;
  }
}

/** JSON media is preserved for account POSTs and checked by the unchanged helper. */
export function sameOriginAccountJson(req: Request) {
  const comparison = comparisonRequest(req, false);
  return comparison !== null && sameOriginJson(comparison);
}

/** Bodyless logout has no incoming media requirement; only the comparison gets JSON. */
export function sameOriginAccountRequest(req: Request) {
  const comparison = comparisonRequest(req, true);
  return comparison !== null && sameOriginJson(comparison);
}
