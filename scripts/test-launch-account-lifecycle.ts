import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { AccountLifecycle, accountSecurity, type AccountPort, type AccountRow } from "../lib/campaign-platform/account-lifecycle";
import { parseAccountMailApproval, type AccountMailApproval } from "../lib/campaign-platform/account-mail-policy";
let checks = 0;
const pass = (name: string) => { checks++; console.log(`PASS ${checks}: ${name}`); };
const salt = "a".repeat(32), password = "fictional-password-only", hash = scryptSync(password, salt, 32).toString("hex");
let now = 1800000000000;
const rows = new Map<string, AccountRow>();
function add(email: string, tenantId: string) { rows.set(email, { email, tenantId, salt, hash, security: null }); }
const port: AccountPort = {
  async read(email) { return structuredClone(rows.get(email) ?? null); },
  async commit(before, next, password) {
    const current = rows.get(before.email);
    if (!current || current.security !== before.security || current.hash !== before.hash || current.tenantId !== before.tenantId) throw new Error("CAS conflict");
    rows.set(before.email, { ...current, ...password, security: JSON.stringify(next) });
  },
};
async function main() {
  const lifecycle = new AccountLifecycle(port, () => now);
  add("owner@example.invalid", "t-owner"); add("other@example.invalid", "t-other");
  assert.equal(await lifecycle.validate({ email: "owner@example.invalid", tenantId: "t-owner", credentialVersion: 0 }), false);
  assert.equal(await lifecycle.issue("absent@example.invalid", "reset"), null);
  pass("unverified and absent accounts do not authenticate or disclose credentials");
  const first = (await lifecycle.issue("owner@example.invalid", "verify"))!;
  assert.ok(first.token); assert.ok(!rows.get(first.email)!.security!.includes(first.token));
  const secret = JSON.parse(Buffer.from(first.token, "base64url").toString()).secret;
  assert.ok(!rows.get(first.email)!.security!.includes(secret));
  assert.equal(await lifecycle.issue(first.email, "verify"), null);
  assert.equal((await lifecycle.mailCheck(first.email, "verify", first.token)).valid, true);
  pass("verification challenges are hash-only, cooldown guarded and scope checked");
  const altered = JSON.parse(Buffer.from(first.token, "base64url").toString());
  for (const delta of [{ email: "other@example.invalid" }, { tenantId: "t-other" }, { purpose: "reset" }, { secret: "X".repeat(43) }, { email: ["owner@example.invalid"] }]) {
    const token = Buffer.from(JSON.stringify({ ...altered, ...delta })).toString("base64url");
    await assert.rejects(() => lifecycle.consume("verify", token));
  }
  pass("wrong mailbox, tenant, purpose, secret and array identity are rejected");
  const consumed = await Promise.allSettled([lifecycle.consume("verify", first.token), lifecycle.consume("verify", first.token)]);
  assert.equal(consumed.filter(x => x.status === "fulfilled").length, 1);
  assert.equal((await lifecycle.mailCheck(first.email, "verify", first.token)).valid, false);
  assert.equal(await lifecycle.validate({ email: first.email, tenantId: "t-owner", credentialVersion: 1 }), true);
  await assert.rejects(() => lifecycle.consume("verify", first.token));
  pass("concurrent verification consumes once and verifies exact account");
  now += 61000;
  const reset = (await lifecycle.issue(first.email, "reset"))!;
  await assert.rejects(() => lifecycle.consume("reset", reset.token, "short"));
  assert.equal((await lifecycle.mailCheck(first.email, "reset", reset.token)).valid, true);
  now += 61000;
  const replacement = (await lifecycle.issue(first.email, "reset"))!;
  await assert.rejects(() => lifecycle.consume("reset", reset.token, "new-fictional-password"));
  await lifecycle.consume("reset", replacement.token, "new-fictional-password");
  assert.notEqual(rows.get(first.email)!.hash, hash);
  assert.equal(scryptSync("new-fictional-password", rows.get(first.email)!.salt, 32).toString("hex"), rows.get(first.email)!.hash);
  assert.equal(await lifecycle.validate({ email: first.email, tenantId: "t-owner", credentialVersion: 1 }), false);
  assert.equal(await lifecycle.validate({ email: first.email, tenantId: "t-owner", credentialVersion: 2 }), true);
  assert.equal(await lifecycle.validate({ email: first.email, tenantId: "t-other", credentialVersion: 2 }), false);
  pass("replacement invalidates prior link; reset changes password and invalidates old sessions");
  now += 61000;
  const expiring = (await lifecycle.issue(first.email, "reset"))!;
  now = expiring.expiresAt;
  await assert.rejects(() => lifecycle.consume("reset", expiring.token, "expired-fictional-password"));
  assert.equal((await lifecycle.mailCheck(first.email, "reset", expiring.token)).valid, false);
  pass("expiry is exclusive at exact boundary");
  now += 86400_000;
  const fresh = await lifecycle.issue(first.email, "reset");
  assert.ok(fresh);
  accountSecurity(rows.get(first.email)!.security);
  for (const security of ['{}', '{"v":1}', JSON.stringify({ ...accountSecurity(rows.get(first.email)!.security), credentialVersion: ["2"] })]) assert.throws(() => accountSecurity(security));
  await assert.rejects(() => lifecycle.run({ op: "issue", purpose: "reset", email: first.email, actor: "forged" } as never));
  pass("fresh request after long expiry works; malformed durable state and extra command keys fail closed");
  const approval: AccountMailApproval = { v: 1, purpose: "launch-account-mail", environment: "preview", websiteRelease: "a".repeat(40), backendRelease: "b".repeat(40),
    origin: "https://launch-fictional.vercel.app", issuedAt: now - 1000, expiresAt: now + 100000, recipients: [first.email] };
  const runtime = { environment: "preview", branch: "campaign-platform-slice", release: approval.websiteRelease };
  assert.ok(parseAccountMailApproval(JSON.stringify(approval), "website", runtime, now));
  assert.ok(parseAccountMailApproval(JSON.stringify(approval), "backend", { ...runtime, branch: "feat/campaign-platform-store", release: approval.backendRelease }, now));
  for (const raw of [undefined, "{}", JSON.stringify({ ...approval, origin: [approval.origin] }), JSON.stringify({ ...approval, recipients: [first.email, first.email] }), JSON.stringify({ ...approval, expiresAt: now }), JSON.stringify({ ...approval, issuedAt: now + 1 }), JSON.stringify({ ...approval, surprise: true })])
    assert.equal(parseAccountMailApproval(raw, "website", runtime, now), null);
  for (const r of [{ ...runtime, environment: "production" }, { ...runtime, branch: "main" }, { ...runtime, release: "c".repeat(40) }])
    assert.equal(parseAccountMailApproval(JSON.stringify(approval), "website", r, now), null);
  pass("sending approval is absent-by-default, exact branch/release/origin/recipient/window bound");
  console.log(`Account lifecycle: ${checks} groups passed. No network or database used.`);
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
