import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { validateRecordQueryPlan, type RecordQueryPlan } from "./record-query";

export const CONTEXT_COOKIE = "__Host-launch_cat_context";
const DOMAIN = "catapult/launch-cat-read/v1\n", TTL = 10 * 60_000;
export type ReadBinding = { session: string; tenant: string; campaign: string; owner: string; nonce: string };
type Purpose = "context" | "proposal";
const secret = () => process.env.PORTAL_WRITE_SECRET ?? "";
const mac = (purpose: string, text: string) => createHmac("sha256", secret()).update(DOMAIN + purpose + "\n" + text).digest();
const equal = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);
const nonceValid = (n: string) => /^[A-Za-z0-9_-]{43}$/.test(n) && Buffer.from(n, "base64url").toString("base64url") === n;
export const newReadNonce = () => randomBytes(32).toString("base64url");
export function requestCookie(req: Request, name: string): string | null {
  const matches = (req.headers.get("cookie") ?? "").split(";").map(s => s.trim()).filter(s => s.startsWith(name + "="));
  if (matches.length !== 1) return null;
  const value = matches[0].slice(name.length + 1);
  return value && value.length <= 8192 ? value : null;
}
export function requestReadNonce(req: Request): string | null {
  const n = requestCookie(req, CONTEXT_COOKIE);
  return n && nonceValid(n) ? n : null;
}
const binding = (b: ReadBinding) => mac("binding", JSON.stringify([b.session, b.tenant, b.campaign, b.owner, b.nonce])).toString("hex");
export function signReadPlan(plan: RecordQueryPlan, purpose: Purpose, b: ReadBinding, now = Date.now()): string | null {
  if (secret().length < 24 || !b.session || !nonceValid(b.nonce) || !Number.isSafeInteger(now) || now < 0) return null;
  const valid = validateRecordQueryPlan(plan);
  if (!valid) return null;
  const text = JSON.stringify({ v: 1, purpose, at: now, exp: now + TTL, binding: binding(b), plan: valid });
  if (Buffer.byteLength(text) > 4096) return null;
  const raw = Buffer.from(text).toString("base64url");
  return raw + "." + mac("signature", raw).toString("base64url");
}
export function verifyReadPlan(token: unknown, purpose: Purpose, b: ReadBinding, now = Date.now()): RecordQueryPlan | null {
  if (secret().length < 24 || !b.session || !nonceValid(b.nonce) || typeof token !== "string" || token.length > 6000 || !Number.isSafeInteger(now) || now < 0) return null;
  const parts = token.split(".");
  if (parts.length !== 2 || parts.some(p => !/^[A-Za-z0-9_-]+$/.test(p))) return null;
  const raw = Buffer.from(parts[0], "base64url"), sig = Buffer.from(parts[1], "base64url");
  if (raw.length > 4096 || raw.toString("base64url") !== parts[0] || sig.length !== 32 || sig.toString("base64url") !== parts[1] || !equal(sig, mac("signature", parts[0]))) return null;
  let p;
  try { p = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)); } catch { return null; }
  if (!p || typeof p !== "object" || Array.isArray(p) || Object.keys(p).sort().join(",") !== "at,binding,exp,plan,purpose,v" ||
    p.v !== 1 || p.purpose !== purpose || typeof p.binding !== "string" || !equal(Buffer.from(p.binding), Buffer.from(binding(b))) ||
    !Number.isSafeInteger(p.at) || !Number.isSafeInteger(p.exp) || p.at > now || p.exp <= now || p.exp - p.at !== TTL) return null;
  return validateRecordQueryPlan(p.plan);
}
