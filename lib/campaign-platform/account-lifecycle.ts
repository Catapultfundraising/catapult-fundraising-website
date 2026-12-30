// Hash-only account challenges. No mail, SQL, session cookies or provider calls.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { AccessError } from "./access-model";

export type AccountPurpose = "verify" | "reset";
type Challenge = { hash: string; expiresAt: number };
export type AccountSecurity = { v: 1; verifiedAt: number | null; credentialVersion: number; issuedAt: number; verify: Challenge | null; reset: Challenge | null };
export type AccountRow = { email: string; tenantId: string; salt: string; hash: string; security: string | null };
export interface AccountPort {
  read(email: string): Promise<AccountRow | null>;
  // CAS includes the password hash as well as the complete prior security state.
  commit(before: AccountRow, next: AccountSecurity, password?: { salt: string; hash: string }): Promise<void>;
}
export type AccountCommand =
  | { op: "issue"; purpose: AccountPurpose; email: string }
  | { op: "mailCheck"; purpose: AccountPurpose; email: string; token: string }
  | { op: "consume"; purpose: AccountPurpose; token: string; password?: string }
  | { op: "validate"; session: { email: string; tenantId: string; credentialVersion?: number } };
function fail(code: "invalid" | "denied" | "conflict" | "expired" | "unavailable", text: string): never { throw new AccessError(code, text); }
const keys = (v: object, k: string) => Object.keys(v).sort().join("|") === k;
const integer = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
export const accountEmail = (v: unknown): v is string => typeof v === "string" && v === v.trim().toLowerCase() && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const accountDigest = (v: string) => createHash("sha256").update(v).digest("hex");
export function accountSecurity(raw: string | null): AccountSecurity {
  if (raw === null) return { v: 1, verifiedAt: null, credentialVersion: 0, issuedAt: 0, verify: null, reset: null };
  try {
    const x = JSON.parse(raw) as AccountSecurity;
    if (!x || !keys(x, "credentialVersion|issuedAt|reset|v|verifiedAt|verify") || x.v !== 1 ||
      !integer(x.credentialVersion) || !integer(x.issuedAt) || x.verifiedAt !== null && (!integer(x.verifiedAt) || !x.verifiedAt)) throw 0;
    for (const c of [x.verify, x.reset]) if (c !== null && (!c || !keys(c, "expiresAt|hash") ||
      typeof c.hash !== "string" || !/^[a-f0-9]{64}$/.test(c.hash) || !integer(c.expiresAt) || c.expiresAt <= x.issuedAt)) throw 0;
    return x;
  } catch { return fail("unavailable", "Account security needs review. No account changes were made."); }
}
export type IssuedAccountMail = { email: string; purpose: AccountPurpose; token: string; expiresAt: number; mailId: string };
export class AccountLifecycle {
  constructor(private port: AccountPort, private now = () => Date.now()) {}
  async issue(email: string, purpose: AccountPurpose): Promise<IssuedAccountMail | null> {
    if (!accountEmail(email) || !["verify", "reset"].includes(purpose)) fail("invalid", "Enter a valid account email.");
    const row = await this.port.read(email);
    // Same public response for absent, verified and throttled accounts. No account discovery.
    if (!row) return null;
    const state = accountSecurity(row.security), now = this.now();
    if (state.issuedAt + 60_000 > now || purpose === "verify" && state.verifiedAt !== null) return null;
    const secret = randomBytes(32).toString("base64url"), hash = accountDigest(secret);
    const expiresAt = now + (purpose === "verify" ? 24 * 3600_000 : 30 * 60_000);
    const next = { ...state, issuedAt: now, verify: null, reset: null, [purpose]: { hash, expiresAt } };
    await this.port.commit(row, next);
    const token = Buffer.from(JSON.stringify({ v: 1, purpose, email, tenantId: row.tenantId, secret })).toString("base64url");
    return { email, purpose, token, expiresAt, mailId: hash };
  }
  async consume(purpose: AccountPurpose, token: string, password?: string) {
    if (!["verify", "reset"].includes(purpose) || typeof token !== "string" || token.length > 2048) fail("invalid", "This account link is invalid.");
    let t: { v: number; purpose: AccountPurpose; email: string; tenantId: string; secret: string };
    try {
      t = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
      if (!t || !keys(t, "email|purpose|secret|tenantId|v") || t.v !== 1 || t.purpose !== purpose || !accountEmail(t.email) ||
        typeof t.tenantId !== "string" || !/^[a-z0-9-]{2,64}$/.test(t.tenantId) ||
        typeof t.secret !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(t.secret)) throw 0;
    } catch { return fail("invalid", "This account link is invalid."); }
    const row = await this.port.read(t.email);
    if (!row || row.tenantId !== t.tenantId) fail("denied", "This account link is no longer available.");
    const state = accountSecurity(row.security), challenge = state[purpose], now = this.now();
    if (!challenge || !timingSafeEqual(Buffer.from(challenge.hash), Buffer.from(accountDigest(t.secret)))) fail("denied", "This account link was replaced or already used.");
    if (now >= challenge.expiresAt) fail("expired", "This account link expired. Request a new one.");
    let credentials: { salt: string; hash: string } | undefined;
    if (purpose === "reset") {
      if (typeof password !== "string" || password.length < 10 || password.length > 200) fail("invalid", "Password must be 10 to 200 characters.");
      const salt = randomBytes(16).toString("hex");
      credentials = { salt, hash: scryptSync(password, salt, 32).toString("hex") };
    }
    // Reset demonstrates mailbox control too. Invalidate every old challenge and old cookie.
    if (!Number.isSafeInteger(state.credentialVersion + 1)) fail("unavailable", "Account security needs review.");
    await this.port.commit(row, { ...state, verifiedAt: state.verifiedAt ?? now, verify: null, reset: null,
      credentialVersion: state.credentialVersion + 1 }, credentials);
    return { ok: true };
  }
  async validate(s: { email: string; tenantId: string; credentialVersion?: number }) {
    if (!s || !accountEmail(s.email) || typeof s.tenantId !== "string" || !integer(s.credentialVersion)) return false;
    const row = await this.port.read(s.email);
    if (!row || row.tenantId !== s.tenantId) return false;
    const state = accountSecurity(row.security);
    return state.verifiedAt !== null && state.credentialVersion === s.credentialVersion;
  }
  async mailCheck(email: string, purpose: AccountPurpose, token: string) {
    if (!accountEmail(email) || !["verify", "reset"].includes(purpose) || typeof token !== "string" || token.length > 2048) return { valid: false };
    try {
      const t = JSON.parse(Buffer.from(token, "base64url").toString("utf8")), row = await this.port.read(email);
      if (!row || t.email !== email || t.tenantId !== row.tenantId || t.purpose !== purpose || t.v !== 1 || typeof t.secret !== "string") return { valid: false };
      const challenge = accountSecurity(row.security)[purpose];
      return { valid: !!challenge && challenge.expiresAt > this.now() && challenge.hash === accountDigest(t.secret) };
    } catch { return { valid: false }; }
  }
  async run(b: AccountCommand): Promise<unknown> {
    if (!b || typeof b !== "object") fail("invalid", "Invalid account request.");
    if (b.op === "issue" && keys(b, "email|op|purpose")) return this.issue(b.email, b.purpose);
    if (b.op === "mailCheck" && keys(b, "email|op|purpose|token")) return this.mailCheck(b.email, b.purpose, b.token);
    if (b.op === "consume" && keys(b, b.password === undefined ? "op|purpose|token" : "op|password|purpose|token")) return this.consume(b.purpose, b.token, b.password);
    if (b.op === "validate" && keys(b, "op|session")) return { valid: await this.validate(b.session) };
    return fail("invalid", "Invalid account request.");
  }
}
