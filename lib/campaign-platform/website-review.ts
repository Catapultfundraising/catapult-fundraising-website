// Private review artifacts only. This contract is NOT a publisher or public reader.
import { createHash } from "node:crypto";
import { validAddressPreference, type WebsiteAddressRequest, type WebsiteRehearsal } from "./website-lifecycle";
export const WEBSITE_RENDERER = "launch-website-v1";
export const WEBSITE_REVIEW_MAX_BYTES = 2 * 1024 * 1024;
export const WEBSITE_HISTORY_MAX_BYTES = 8 * 1024 * 1024;
export type WebsiteSnapshot = {
  id: string; requestId: string; sourceDigest: string; renderer: typeof WEBSITE_RENDERER;
  html: string; sha256: string; bytes: number; reviewedBy: string; reviewedAt: number;
};
export type WebsiteWithdrawal = { id: string; by: string; at: number; reason: string };
export type WebsiteReviews = { snapshots: WebsiteSnapshot[]; withdrawals: WebsiteWithdrawal[]; addresses?: WebsiteAddressRequest[]; rehearsals?: WebsiteRehearsal[] };
const keys = (o: object, fields: string[]) => Object.keys(o).sort().join("|") === fields.slice().sort().join("|");
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const hex = (v: unknown, n = 64): v is string => typeof v === "string" && new RegExp(`^[a-f0-9]{${n}}$`).test(v);
export const websiteHash = (html: string) => createHash("sha256").update(html, "utf8").digest("hex");
function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (object(v)) return Object.fromEntries(Object.keys(v).sort().map(k => [k, canonical(v[k])]));
  return v;
}
/** Conservative whole-saved-body identity; no prospect values are returned. */
export function websiteSourceDigest(body: string) {
  const c = JSON.parse(body);
  if (!object(c)) throw Error("invalid-website-source");
  delete c.access; // Read-time role decoration is not part of the stored campaign.
  return websiteHash(JSON.stringify(canonical(c)));
}
export function validWebsiteArtifact(v: unknown): v is Pick<WebsiteSnapshot, "renderer" | "html" | "sha256" | "bytes"> {
  return object(v) && keys(v, ["renderer", "html", "sha256", "bytes"]) &&
    v.renderer === WEBSITE_RENDERER && typeof v.html === "string" && v.html.startsWith("<!doctype html>") &&
    Number.isSafeInteger(v.bytes) && Number(v.bytes) > 0 && Number(v.bytes) <= WEBSITE_REVIEW_MAX_BYTES &&
    Buffer.byteLength(v.html, "utf8") === v.bytes && v.sha256 === websiteHash(v.html);
}
const person = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 300 && !/[\u0000-\u001f\u007f]/.test(v);
const time = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) > 0 && Number(v) <= 8640000000000000;
export function validWebsiteReviews(v: unknown): v is WebsiteReviews {
  if (!object(v) || !keys(v, ["snapshots", "withdrawals", ...(Object.prototype.hasOwnProperty.call(v, "addresses") ? ["addresses"] : []), ...(Object.prototype.hasOwnProperty.call(v, "rehearsals") ? ["rehearsals"] : [])]) || !Array.isArray(v.snapshots) || !Array.isArray(v.withdrawals)) return false;
  const ids = new Set<string>(), requests = new Set<string>(), withdrawn = new Set<string>();
  let total = 0;
  for (const s of v.snapshots) {
    if (!object(s) || !keys(s, ["id", "requestId", "sourceDigest", "renderer", "html", "sha256", "bytes", "reviewedBy", "reviewedAt"]) ||
      !hex(s.id, 20) || ids.has(s.id) || !hex(s.requestId) || requests.has(s.requestId) || !hex(s.sourceDigest) ||
      !person(s.reviewedBy) || !time(s.reviewedAt) ||
      !validWebsiteArtifact({ renderer: s.renderer, html: s.html, sha256: s.sha256, bytes: s.bytes })) return false;
    ids.add(s.id); requests.add(s.requestId); total += Number(s.bytes);
  }
  if (total > WEBSITE_HISTORY_MAX_BYTES || v.snapshots.length > 1000) return false;
  for (const w of v.withdrawals) {
    if (!object(w) || !keys(w, ["id", "by", "at", "reason"]) || !hex(w.id, 20) || !ids.has(w.id) || withdrawn.has(w.id) ||
      !person(w.by) || !time(w.at) || !person(w.reason) || !w.reason.trim() ||
      Number(w.at) < Number(v.snapshots.find(s => s.id === w.id)!.reviewedAt)) return false;
    withdrawn.add(w.id);
  }
  const addressIds = new Set<string>(), addressRequests = new Set<string>(), rehearsalIds = new Set<string>(), rehearsalRequests = new Set<string>();
  if (v.addresses !== undefined) {
    if (!Array.isArray(v.addresses) || v.addresses.length > 1000) return false;
    for (const a of v.addresses) {
      if (!object(a) || !keys(a, ["id", "requestId", "kind", "value", "by", "at", "verification"]) ||
        !hex(a.id, 20) || addressIds.has(a.id) || !hex(a.requestId) || addressRequests.has(a.requestId) ||
        !validAddressPreference(a.kind, a.value) || !person(a.by) || !time(a.at) || a.verification !== "pending") return false;
      addressIds.add(a.id); addressRequests.add(a.requestId);
    }
  }
  if (v.rehearsals !== undefined) {
    if (!Array.isArray(v.rehearsals) || v.rehearsals.length > 1000) return false;
    for (const r of v.rehearsals) {
      if (!object(r) || !keys(r, ["id", "requestId", "snapshotId", "sha256", "sourceDigest", "addressRequestId", "by", "at", "visibility"]) ||
        !hex(r.id, 20) || rehearsalIds.has(r.id) || !hex(r.requestId) || rehearsalRequests.has(r.requestId) ||
        !person(r.by) || !time(r.at) || r.visibility !== "private-only") return false;
      const snapshot = v.snapshots.find(s => s.id === r.snapshotId), address = (v.addresses as WebsiteAddressRequest[] | undefined)?.find(a => a.id === r.addressRequestId);
      if (!snapshot || !address || r.sha256 !== snapshot.sha256 || r.sourceDigest !== snapshot.sourceDigest || Number(r.at) < Math.max(Number(snapshot.reviewedAt), address.at)) return false;
      rehearsalIds.add(r.id); rehearsalRequests.add(r.requestId);
    }
  }
  return true;
}
