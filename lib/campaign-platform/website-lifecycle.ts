// Client-safe private rehearsal contract. No domain reservation, entitlement or public reader.
export type WebsiteAddressRequest = {
  id: string; requestId: string; kind: "catapult-managed" | "client-domain"; value: string;
  by: string; at: number; verification: "pending";
};
export type WebsiteRehearsal = {
  id: string; requestId: string; snapshotId: string; sha256: string; sourceDigest: string;
  addressRequestId: string; by: string; at: number; visibility: "private-only";
};
export function validAddressPreference(kind: unknown, value: unknown): value is string {
  if (typeof value !== "string" || value !== value.toLowerCase() || value !== value.trim()) return false;
  if (kind === "catapult-managed") return /^[a-z][a-z0-9-]{1,61}[a-z0-9]$/.test(value) && !value.includes("--");
  if (kind !== "client-domain" || value.length > 253 || !value.includes(".") || /^[\d.]+$/.test(value)) return false;
  const parts = value.split(".");
  return parts.length >= 2 && /^[a-z]{2,63}$/.test(parts[parts.length - 1]) &&
    parts.every(p => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(p)) &&
    !/\.(?:localhost|local|internal|test|invalid|example|onion)$/.test(value);
}
/** Deliberately not configurable. A future operational package must replace this contract. */
export function publicWebsiteReadContract() {
  return { status: 404 as const, html: null, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" } };
}
export const PRIVATE_PREVIEW_CSP = "default-src 'none'; script-src 'none'; connect-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src 'none'; media-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
/** Preview-only derivative. Never hash/store this as the reviewed original artifact.
 * The only input is the existing trusted server renderer, not arbitrary uploaded HTML.
 * Disable hyperlinks as well as passive resources; sandbox alone does not prevent network reads.
 */
export function isolatedWebsitePreview(html: string) {
  const inert = html.replace(/<a\b[^>]*>/gi, "<span>").replace(/<\/a\s*>/gi, "</span>")
    .replace(/<base\b[^>]*>/gi, "").replace(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh\b[^>]*>/gi, "");
  const policy = `<meta http-equiv="Content-Security-Policy" content="${PRIVATE_PREVIEW_CSP}"><meta name="referrer" content="no-referrer">`;
  return inert.replace(/<head\b[^>]*>/i, `<head>${policy}`);
}
