import assert from "node:assert/strict";
import vm from "node:vm";
import { deliverAccountMail, resendAccountMail } from "../lib/campaign-platform/account-mail.server";
import { requestAccountMail, inviteAccountMail } from "../lib/campaign-platform/account-actions.server";
import { MemoryStore, signSession, readSession } from "../lib/campaign-platform/store";
import { LAUNCH_PRIVACY_BOOTSTRAP } from "../lib/campaign-platform/preview-privacy";
import type { AccountMailApproval } from "../lib/campaign-platform/account-mail-policy";
import type { TenantRecord } from "../lib/campaign-platform/tenant";
import { AccountLifecycle, accountSecurity, type AccountPort, type AccountRow } from "../lib/campaign-platform/account-lifecycle";
let count = 0; const pass = (name: string) => { console.log(`PASS ${++count}: ${name}`); };
let now = Date.now();
const approval: AccountMailApproval = { v: 1, purpose: "launch-account-mail", environment: "preview", websiteRelease: "a".repeat(40), backendRelease: "b".repeat(40),
  origin: "https://launch-fictional.vercel.app", issuedAt: now - 1000, expiresAt: now + 1000000, recipients: ["owner@example.invalid", "guest@example.invalid"] };
const row: AccountRow = { email: "owner@example.invalid", tenantId: "t-owner", salt: "a".repeat(32), hash: "b".repeat(64), security: null };
const port: AccountPort = {
  async read(email) { return email === row.email ? structuredClone(row) : null; },
  async commit(before, next, password) { assert.equal(before.security, row.security); Object.assign(row, password, { security: JSON.stringify(next) }); },
};
async function main() {
  // Any accidental real provider call terminates the offline proof.
  globalThis.fetch = async () => { throw new Error("NETWORK FORBIDDEN"); };
  const sent: { body: { from: string; to: string[]; subject: string; text: string }; key: string }[] = [];
  let current: AccountMailApproval | null = approval;
  const ports = { approval: () => current, now: () => now, send: async (body: typeof sent[number]["body"], key: string) => { sent.push({ body, key }); } };
  const lifecycle = new AccountLifecycle(port, () => now);
  const store = new MemoryStore();
  // Compose the actual website request coordinator with the actual lifecycle wire commands.
  store.account = async command => lifecycle.run(JSON.parse(JSON.stringify(command)));
  await requestAccountMail(store, row.email, "verify", ports);
  assert.equal(sent.length, 1); assert.equal(sent[0].body.from, "Catapult Launch <website@catapultfr.com>");
  assert.deepEqual(sent[0].body.to, [row.email]); assert.ok(sent[0].body.text.includes("Powered by Catapult Launch · catapultfr.com"));
  assert.ok(!sent[0].body.text.includes("—"));
  const match = sent[0].body.text.match(/https:\/\/[^\s]+#verify=([^\s]+)/)!;
  await lifecycle.consume("verify", decodeURIComponent(match[1]));
  assert.notEqual(accountSecurity(row.security).verifiedAt, null);
  pass("website preparation → exact wire commands → hashed backend challenge → Resend envelope → consume");
  await requestAccountMail(store, "missing@example.invalid", "verify", ports);
  await requestAccountMail(store, row.email, "verify", ports);
  assert.equal(sent.length, 1);
  current = null;
  await assert.rejects(() => requestAccountMail(store, row.email, "reset", ports));
  assert.equal(sent.length, 1);
  pass("unknown/ineligible/verified addresses do not send; gate is default off");
  current = approval;
  const mail = { to: row.email, purpose: "reset" as const, token: "fictional-token", expiresAt: now + 10000, mailId: "fictional-id" };
  await assert.rejects(() => deliverAccountMail(mail, { ...ports, validate: async () => { now = approval.expiresAt; } }));
  assert.equal(sent.length, 1);
  now = approval.issuedAt + 2000;
  await assert.rejects(() => deliverAccountMail(mail, { ...ports, validate: async () => { current = null; } }));
  assert.equal(sent.length, 1);
  current = approval;
  await assert.rejects(() => deliverAccountMail(mail, { ...ports, validate: async () => { throw new Error("revoked"); } }));
  assert.equal(sent.length, 1);
  pass("delayed validation expiry, approval withdrawal and scope revocation all stop pre-wire");
  const accepted = await deliverAccountMail({ ...mail, expiresAt: now + 10000 }, { ...ports, validate: async () => {},
    send: async (body, key) => { sent.push({ body, key }); now = approval.expiresAt; } });
  assert.deepEqual(accepted, { accepted: true, delivery: "unconfirmed" });
  now = approval.issuedAt + 2000;
  await assert.rejects(() => deliverAccountMail(mail, { ...ports, validate: async () => {}, send: async () => { throw new Error("timeout"); } }),
    /acceptance could not be confirmed/);
  pass("post-wire expiry stays unconfirmed acceptance; timeout never claims nothing sent or retries");
  // Real existing ACL and MemoryStore, not a replacement invitation implementation.
  const aclStore = new MemoryStore();
  await aclStore.createAccount("owner@example.invalid", "fictional-owner-password", "t-owner");
  await aclStore.createAccount("guest@example.invalid", "fictional-guest-password", "t-guest");
  const owner = { email: "owner@example.invalid", tenantId: "t-owner", credentialVersion: 1 }, guest = { email: "guest@example.invalid", tenantId: "t-guest", credentialVersion: 1 };
  const ref = { tenantId: "t-owner", id: "campaign1" };
  await aclStore.saveCampaign(owner, { id: ref.id, name: "Fictional campaign", createdAt: "fictional", updatedAt: "fictional" } as unknown as TenantRecord);
  // Clocked durable security for both fictional accounts, preserving real ACL port.
  const originalAccount = aclStore.account.bind(aclStore);
  for (const email of [owner.email, guest.email]) {
    const issued = await originalAccount({ op: "issue", purpose: "verify", email }) as { token: string };
    await originalAccount({ op: "consume", purpose: "verify", token: issued.token });
  }
  const before = sent.length;
  await inviteAccountMail(aclStore, owner, ref, guest.email, "viewer", ports);
  assert.equal(sent.length, before + 1);
  const inviteMatch = sent.at(-1)!.body.text.match(/#invite=([^\s]+)/)!;
  const token = decodeURIComponent(inviteMatch[1]);
  await assert.rejects(() => aclStore.access(owner, { op: "redeem", token }));
  const changed = JSON.parse(Buffer.from(token, "base64url").toString()); changed.id = "campaign2";
  await assert.rejects(() => aclStore.access(guest, { op: "redeem", token: Buffer.from(JSON.stringify(changed)).toString("base64url") }));
  await aclStore.access(guest, { op: "redeem", token });
  await assert.rejects(() => aclStore.access(guest, { op: "redeem", token }));
  pass("automatic invitation envelope uses real ACL: intended mailbox/campaign binding and one-use acceptance");
  await inviteAccountMail(aclStore, owner, ref, guest.email, "staff", ports);
  const revokedToken = decodeURIComponent(sent.at(-1)!.body.text.match(/#invite=([^\s]+)/)![1]);
  const t = JSON.parse(Buffer.from(revokedToken, "base64url").toString());
  await aclStore.access(owner, { op: "revoke", ref, invitationId: t.invitationId });
  await assert.rejects(() => aclStore.access(guest, { op: "redeem", token: revokedToken }));
  const realAccess = aclStore.access.bind(aclStore);
  let revokeBeforeValidation = true;
  aclStore.access = async (s, command) => {
    const out = await realAccess(s, command);
    if (command.op === "invite" && revokeBeforeValidation) {
      const issue = JSON.parse(Buffer.from((out as { token: string }).token, "base64url").toString());
      await realAccess(owner, { op: "revoke", ref, invitationId: issue.invitationId });
    }
    return out;
  };
  const beforeRevocation = sent.length;
  await assert.rejects(() => inviteAccountMail(aclStore, owner, ref, guest.email, "staff", ports));
  assert.equal(sent.length, beforeRevocation);
  revokeBeforeValidation = false;
  pass("revoked link cannot redeem and revocation during preparation blocks provider dispatch");
  const expiredInvite = await realAccess(owner, { op: "invite", ref, email: guest.email, role: "viewer" }) as { token: string; expiresAt: number };
  const realNow = Date.now;
  try { Date.now = () => expiredInvite.expiresAt; await assert.rejects(() => realAccess(guest, { op: "redeem", token: expiredInvite.token })); }
  finally { Date.now = realNow; }
  assert.ok(expiredInvite.expiresAt >= realNow() + 7 * 86400_000 - 1000);
  pass("existing seven-day invitation expiry denies redemption at the exact boundary");
  const cookie = signSession(owner, "fictional-cookie-signing-key");
  assert.deepEqual(readSession(cookie, "fictional-cookie-signing-key"), owner);
  assert.equal(readSession(cookie + "tampered", "fictional-cookie-signing-key"), null);
  pass("credential epoch survives existing signed cookie format and tampering denies");
  const calls: { url: string; init: RequestInit }[] = [];
  process.env.RESEND_API_KEY = "fictional-offline-key-not-a-credential";
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init: init! }); return new Response(JSON.stringify({ id: "fictional-provider-receipt" }), { status: 200 }); };
  await resendAccountMail(sent[0].body, sent[0].key);
  assert.equal(calls.length, 1); assert.equal(calls[0].url, "https://api.resend.com/emails");
  assert.deepEqual(JSON.parse(calls[0].init.body as string), sent[0].body);
  assert.equal((calls[0].init.headers as Record<string, string>)["idempotency-key"], sent[0].key);
  globalThis.fetch = async () => new Response("provider error with private content", { status: 500 });
  await assert.rejects(() => resendAccountMail(sent[0].body, sent[0].key), /Unconfirmed provider acceptance/);
  delete process.env.RESEND_API_KEY;
  globalThis.fetch = async () => { throw new Error("NETWORK FORBIDDEN"); };
  pass("actual Resend adapter composes one idempotent JSON request; provider failure is sanitized with no retry");
  // Parser-time real bootstrap, then same-document hash change, without any providers.
  const listeners: Record<string, (() => void)[]> = {};
  const win = { location: { pathname: "/campaign-platform-preview/account", hash: "#reset=fictional-first", search: "" }, history: {
    replaceState: (_s: unknown, _t: unknown, _url: unknown) => { win.location.hash = ""; },
    pushState: () => {},
  }, dispatchEvent: (e: { type: string }) => { for (const f of listeners[e.type] ?? []) f(); },
    addEventListener: (name: string, f: () => void) => { (listeners[name] ??= []).push(f); } };
  vm.runInNewContext(LAUNCH_PRIVACY_BOOTSTRAP, { window: win, URLSearchParams, Event: class { constructor(public type: string) {} } });
  assert.equal(win.location.hash, "");
  assert.deepEqual(JSON.parse(JSON.stringify((win as unknown as { __catapultLaunchAccount: unknown }).__catapultLaunchAccount)), { purpose: "reset", token: "fictional-first" });
  win.location.hash = "#verify=fictional-second"; win.dispatchEvent({ type: "hashchange" });
  assert.equal(win.location.hash, "");
  assert.deepEqual(JSON.parse(JSON.stringify((win as unknown as { __catapultLaunchAccount: unknown }).__catapultLaunchAccount)), { purpose: "verify", token: "fictional-second" });
  pass("parser-time account intake scrubs initial and mounted-page hash changes before providers");
  console.log(`Account mail composition: ${count} groups passed. No real mail/provider/SQL calls.`);
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
