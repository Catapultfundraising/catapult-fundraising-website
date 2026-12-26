import { scryptSync, timingSafeEqual } from "node:crypto";
import { ApiError } from "./model";
export type Scope = "research:draft:create" | "research:draft:update" | "research:draft:read";
export interface KeyRecord { id: string; salt: string; hash: string; scopes: Scope[]; }
const scopes: Scope[] = ["research:draft:create", "research:draft:update", "research:draft:read"];
/** Read from this deployment's environment for each request.
 * Immutable deployments retain their old configuration; env edits/new deployments
 * do not revoke keys at older URLs. See docs/research-draft-api.md for retirement.
 */
export function parseKeys(raw: string | undefined): KeyRecord[] {
  let keys: unknown;
  try { keys = JSON.parse(raw || "null"); } catch { return []; }
  if (!Array.isArray(keys) || keys.length < 1 || keys.length > 2) return [];
  const ids = new Set<string>();
  for (const k of keys) {
    if (!k || Object.keys(k).sort().join(",") !== "hash,id,salt,scopes" ||
      typeof k.id !== "string" || !/^[a-zA-Z0-9-]{1,64}$/.test(k.id) || ids.has(k.id) ||
      typeof k.salt !== "string" || !/^[a-f0-9]{32}$/.test(k.salt) ||
      typeof k.hash !== "string" || !/^[a-f0-9]{64}$/.test(k.hash) ||
      !Array.isArray(k.scopes) || !k.scopes.length || k.scopes.some((s: any) => !scopes.includes(s))) return [];
    ids.add(k.id);
  }
  return keys as KeyRecord[];
}
export function authenticate(req: Request, scope: Scope, keys: KeyRecord[]): KeyRecord {
  if (new URL(req.url).protocol !== "https:" || req.headers.get("x-forwarded-proto") === "http")
    throw new ApiError(400, "https_required", "HTTPS is required.");
  const match = /^Bearer ([A-Za-z0-9_-]{32,256})$/.exec(req.headers.get("authorization") || "");
  if (!match) throw new ApiError(401, "unauthorized", "Missing or invalid API key.");
  let key: KeyRecord | undefined;
  // All active keys are checked, without early-exit timing comparison or logging.
  for (const k of keys) {
    const digest = scryptSync(match[1], Buffer.from(k.salt, "hex"), 32);
    if (timingSafeEqual(digest, Buffer.from(k.hash, "hex"))) key = k;
  }
  if (!key) throw new ApiError(401, "unauthorized", "Missing or invalid API key.");
  if (!key.scopes.includes(scope)) throw new ApiError(403, "forbidden_scope", "Key lacks required scope.");
  return key;
}
