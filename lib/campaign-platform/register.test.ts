import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../../app/api/campaign-platform/register/route";
import { POST as login } from "../../app/api/campaign-platform/login/route";
import { readSession } from "./store";
import { getStore } from "./server";
import { createHmac } from "node:crypto";
process.env.PORTAL_WRITE_SECRET = "y".repeat(32); process.env.CP_STORE = "memory";
process.env.VERCEL_ENV = "preview"; process.env.VERCEL_GIT_COMMIT_REF = "campaign-platform-slice"; process.env.VERCEL_GIT_COMMIT_SHA = "a".repeat(40);
const recipients = ["a@one.org", "b@two.org", "c@x.org", "d@x.org", ...Array.from({ length: 6 }, (_, i) => `f${i}@x.org`), "g@x.org"];
const sent: { text: string; to: string[] }[] = [];
globalThis.fetch = async (url, init) => {
  assert.equal(String(url), "https://api.resend.com/emails");
  sent.push(JSON.parse(init!.body as string));
  return new Response(JSON.stringify({ id: "fictional-provider-acceptance" }), { status: 200 });
};
const reg = (b: object, ip = "1.1.1.1") => POST(new Request("https://launch-fictional.vercel.app/api/campaign-platform/register", {
  method: "POST", headers: { "x-forwarded-for": ip, "content-type": "application/json", origin: "https://launch-fictional.vercel.app" }, body: JSON.stringify(b),
}));
test("signup is unavailable without reviewed mail authority and creates no provider request", async () => {
  delete process.env.CP_ACCOUNT_MAIL_APPROVAL; delete process.env.CP_ACCOUNT_SECURITY_ENABLED;
  assert.equal((await reg({ email: recipients[0], password: "long-enough-pw1" })).status, 503);
  assert.equal(sent.length, 0);
});
test("signup creates isolated pending accounts; only mailbox proof permits normal sign-in", async () => {
  process.env.CP_ACCOUNT_SECURITY_ENABLED = "true"; process.env.RESEND_API_KEY = "fictional-offline-key";
  process.env.CP_ACCOUNT_MAIL_APPROVAL = JSON.stringify({ v: 1, purpose: "launch-account-mail", environment: "preview", websiteRelease: "a".repeat(40), backendRelease: "b".repeat(40),
    origin: "https://launch-fictional.vercel.app", issuedAt: Date.now() - 1000, expiresAt: Date.now() + 3600000, recipients });
  const a = await reg({ email: "a@one.org", password: "long-enough-pw1", tenantId: "victim" });
  const b = await reg({ email: "b@two.org", password: "long-enough-pw2" }, "2.2.2.2");
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.equal((await a.json()).pendingVerification, true);
  // Signup deletes any previous account cookie. It never issues an authenticated replacement.
  assert.ok(!a.headers.get("set-cookie")?.includes("HttpOnly"));
  assert.equal((await (await getStore()).verify("a@one.org", "wrong-password")), null);
  await assert.rejects(() => (getStore().then(store => store.verify("a@one.org", "long-enough-pw1"))));
  const store = await getStore();
  for (const mail of sent) await store.account({ op: "consume", purpose: "verify", token: decodeURIComponent(mail.text.match(/#verify=([^\s]+)/)![1]) });
  const sessions = [];
  for (const [email, password] of [["a@one.org", "long-enough-pw1"], ["b@two.org", "long-enough-pw2"]]) {
    const response = await login(new Request("https://launch-fictional.vercel.app/api/campaign-platform/login", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }),
    }));
    assert.equal(response.status, 200);
    const key = createHmac("sha256", "y".repeat(32)).update("campaign-platform-session-v1").digest("hex");
    sessions.push(readSession(/catapult_cp_session=([^;]+)/.exec(response.headers.get("set-cookie")!)![1], key)!);
  }
  assert.match(sessions[0].tenantId, /^t-[0-9a-f]{24}$/); assert.notEqual(sessions[0].tenantId, sessions[1].tenantId);
  assert.equal(sessions[0].credentialVersion, 1);
});
test("rejects duplicates, weak passwords, malformed scalar inputs, honeypot and floods", async () => {
  assert.equal((await reg({ email: "a@one.org", password: "long-enough-pw1" }, "3.3.3.3")).status, 400);
  assert.equal((await reg({ email: "c@x.org", password: "short" }, "3.3.3.3")).status, 400);
  assert.equal((await reg({ email: "nope", password: "long-enough-pw1" }, "3.3.3.3")).status, 400);
  assert.equal((await reg({ email: ["c@x.org"], password: "long-enough-pw1" }, "3.3.3.3")).status, 400);
  assert.equal((await reg({ email: "d@x.org", password: "long-enough-pw1", website: "spam" }, "3.3.3.3")).status, 400);
  for (let i = 0; i < 5; i++) await reg({ email: `f${i}@x.org`, password: "long-enough-pw1" }, "9.9.9.9");
  assert.equal((await reg({ email: "g@x.org", password: "long-enough-pw1" }, "9.9.9.9")).status, 429);
});
