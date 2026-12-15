/* Offline paired actual-route composition. Run from website:
 * LAUNCH_ACCOUNT_BACKEND=/path/to/backend node scripts/test-launch-account-wire.cjs
 * SQL engine and base credential CRUD are fictional; lifecycle/runtime/SQL adapter,
 * approval parser, EngageStore, website handlers, cookie signing/validation and
 * Resend adapter are the actual checked-out sources. No sockets are opened.
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const ts = require("typescript");
const web = process.cwd(), backend = process.env.LAUNCH_ACCOUNT_BACKEND;
assert.ok(backend && fs.existsSync(path.join(backend, "app/api/campaign-platform/route.ts")), "Set LAUNCH_ACCOUNT_BACKEND to the exact paired backend source");
class FakeResponse extends Response {
  static json(value, init) { return new FakeResponse(JSON.stringify(value), { ...init, headers: { "content-type": "application/json", ...init?.headers } }); }
  changes = [];
  cookies = { set: (...args) => this.changes.push(["set", ...args]), delete: (...args) => this.changes.push(["delete", ...args]) };
}
let jar;
function loader(root, mocks) {
  const cache = new Map();
  function load(file) {
    file = path.resolve(file);
    if (Object.hasOwn(mocks, file)) return mocks[file];
    if (cache.has(file)) return cache.get(file).exports;
    const source = fs.readFileSync(file, "utf8"), module = { exports: {} }; cache.set(file, module);
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, esModuleInterop: true } }).outputText;
    function customRequire(id) {
      if (id === "server-only") return {};
      if (id === "next/server") return { NextResponse: FakeResponse };
      if (id === "next/headers") return { cookies: async () => ({ get: () => jar ? { value: jar } : undefined }) };
      if (!id.startsWith(".") && !id.startsWith("@/")) return require(id);
      const base = id.startsWith("@/") ? path.join(root, id.slice(2)) : path.resolve(path.dirname(file), id);
      const found = [base, base + ".ts", base + ".tsx", path.join(base, "index.ts")].find(f => fs.existsSync(f) && fs.statSync(f).isFile()) || base + ".ts";
      return load(found);
    }
    vm.runInThisContext(`(function(require,module,exports,__filename,__dirname){${code}\n})`, { filename: file })(customRequire, module, module.exports, file, path.dirname(file));
    return module.exports;
  }
  return rel => load(path.join(root, rel));
}
const webLoad = loader(web, {});
const model = webLoad("lib/campaign-platform/access-model.ts");
const accounts = new Map(), sqlTrace = [], rpcTrace = [], provider = [];
let afterVerified;
const derive = (password, salt) => crypto.scryptSync(password, salt, 32).toString("hex");
const forbidden = name => () => { throw new Error("Unexpected effect: " + name); };
const backendMocks = {};
const mock = (rel, value) => { backendMocks[path.join(backend, rel)] = value; };
mock("lib/campaign-platform/access-model.ts", model);
mock("lib/campaignPlatform.ts", {
  validTenant: t => typeof t === "string" && /^[a-z0-9-]{2,64}$/.test(t),
  createAccount: async (email, password, tenantId) => { assert.ok(!accounts.has(email)); const salt = crypto.randomBytes(16).toString("hex"); accounts.set(email, { email, tenantId, salt, hash: derive(password, salt), security: null }); },
  verify: async (email, password) => {
    const a = accounts.get(email.trim().toLowerCase()), session = a && a.hash === derive(password, a.salt) ? { email: a.email, tenantId: a.tenantId } : null;
    if (session && afterVerified) { const action = afterVerified; afterVerified = undefined; action(a); }
    return session;
  },
});
mock("lib/db/mssql.ts", { qOnce: async (text, params) => {
  assert.ok(!/\bCREATE\b|\bALTER\b|\bDELETE\b/i.test(text), "No DDL or deletion allowed");
  sqlTrace.push(text);
  const row = accounts.get(params.email);
  if (text.startsWith("SELECT email,")) return row ? [{ email: row.email, tenant_id: row.tenantId, salt: row.salt, hash: row.hash, account_security: row.security }] : [];
  assert.ok(text.startsWith("UPDATE engage.cp_accounts SET account_security=@next"));
  assert.ok(text.includes("OUTPUT 1 AS ok") && text.includes("hash=@priorHash") && text.includes("DATALENGTH(account_security)=DATALENGTH(@expected)") && text.includes("Latin1_General_100_BIN2"));
  if (!row || row.tenantId !== params.tenant || row.hash !== params.priorHash || row.security !== params.expected) return [];
  row.security = params.next;
  if (params.hash !== null) { row.hash = params.hash; row.salt = params.salt; }
  return [{ ok: 1 }];
} });
for (const [file, names] of [
  ["narrative-schema", ["narrativeResponseFormat"]],
  ["screening-model", ["CampaignScreening", "runScreening"]],
  ["services-model", ["CampaignServices", "runServices"]],
  ["capped-screening-backend.server", ["runCappedScreeningCommand"]],
  ["storage-acceptance.server", ["runStorageAcceptance"]],
  ["survey-delivery-backend.server", ["runSurveyDelivery"]],
  ["checkout-runtime.server", ["TestCheckoutRuntime"]],
  ["subscription-runtime.server", ["SubscriptionRuntime"]],
  ["access-command", ["runAccess"]],
]) mock("lib/campaign-platform/" + file + ".ts", Object.fromEntries(names.map(n => [n, forbidden(n)])));
const backLoad = loader(backend, backendMocks);
const backendRoute = backLoad("app/api/campaign-platform/route.ts");
let clock = Date.now(), groups = 0;
const approval = { v: 1, purpose: "launch-account-mail", environment: "preview", websiteRelease: "a".repeat(40), backendRelease: "b".repeat(40),
  origin: "https://launch-fictional.vercel.app", issuedAt: clock - 1000, expiresAt: clock + 3600000, recipients: ["wire@example.invalid"] };
process.env.PORTAL_WRITE_SECRET = "fictional-offline-transport-secret-not-a-credential";
process.env.RESEND_API_KEY = "fictional-offline-provider-key-not-a-credential";
process.env.ENGAGE_CAMPAIGN_URL = "https://backend-fictional.invalid/api/campaign-platform";
process.env.VERCEL_ENV = "preview"; process.env.VERCEL_GIT_COMMIT_REF = "campaign-platform-slice"; process.env.VERCEL_GIT_COMMIT_SHA = approval.websiteRelease;
const request = (route, body, origin = approval.origin) => new Request("https://internal.invalid:3000/api/campaign-platform/" + route, { method: "POST",
  headers: { host: "launch-fictional.vercel.app", origin, "content-type": "application/json" }, body: JSON.stringify(body) });
async function body(response) { return JSON.parse(await response.text()); }
const pass = name => console.log(`PASS ${++groups}: ${name}`);
async function main() {
  const oldNow = Date.now; Date.now = () => clock;
  try {
    globalThis.fetch = async (url, init) => {
      if (String(url) === process.env.ENGAGE_CAMPAIGN_URL) {
        rpcTrace.push(JSON.parse(init.body));
        const oldBranch = process.env.VERCEL_GIT_COMMIT_REF, oldRelease = process.env.VERCEL_GIT_COMMIT_SHA;
        process.env.VERCEL_GIT_COMMIT_REF = "feat/campaign-platform-store"; process.env.VERCEL_GIT_COMMIT_SHA = approval.backendRelease;
        try { return await backendRoute.POST(new Request(String(url), init)); }
        finally { process.env.VERCEL_GIT_COMMIT_REF = oldBranch; process.env.VERCEL_GIT_COMMIT_SHA = oldRelease; }
      }
      if (String(url) === "https://api.resend.com/emails") { provider.push({ body: JSON.parse(init.body), headers: init.headers }); return new Response(JSON.stringify({ id: "fictional-accepted" }), { status: 200 }); }
      throw new Error("NETWORK FORBIDDEN: unexpected destination");
    };
    const register = webLoad("app/api/campaign-platform/register/route.ts"), login = webLoad("app/api/campaign-platform/login/route.ts"),
      account = webLoad("app/api/campaign-platform/account/route.ts");
    const credentials = { email: "wire@example.invalid", password: "fictional-wire-password" };
    let response = await register.POST(request("register", credentials));
    assert.equal(response.status, 503); assert.equal(rpcTrace.length, 0); assert.equal(provider.length, 0);
    process.env.CP_ACCOUNT_SECURITY_ENABLED = "true"; process.env.CP_ACCOUNT_MAIL_APPROVAL = JSON.stringify(approval);
    response = await register.POST(request("register", credentials, "https://foreign.invalid"));
    assert.equal(response.status, 403); assert.equal(rpcTrace.length, 0); assert.equal(provider.length, 0);
    pass("actual default-off signup and foreign-origin signup have zero store/mail effects");
    response = await register.POST(request("register", credentials));
    assert.equal(response.status, 200); const result = await body(response);
    assert.equal(result.pendingVerification, true); assert.equal(result.email, undefined);
    assert.deepEqual(response.changes, [["delete", "catapult_cp_session"]]); assert.equal(provider.length, 1);
    assert.equal(provider[0].body.from, "Catapult Launch <website@catapultfr.com>");
    assert.deepEqual(provider[0].body.to, [credentials.email]);
    assert.equal(JSON.stringify(result).includes("#verify"), false);
    assert.deepEqual(rpcTrace.map(b => b.action), ["createAccount", "accountLifecycle", "accountLifecycle"]);
    for (const call of rpcTrace.filter(b => b.action === "accountLifecycle")) assert.deepEqual(Object.keys(call).sort(), ["action", "command"]);
    pass("actual signup → EngageStore → authenticated receiver → SQL CAS → Resend request; no authenticated signup cookie");
    response = await login.POST(request("login", credentials)); assert.notEqual(response.status, 200); assert.equal(response.changes.length, 0);
    const verifyToken = decodeURIComponent(provider[0].body.text.match(/#verify=([^\s]+)/)[1]);
    response = await account.POST(request("account", { op: "complete", purpose: "verify", token: verifyToken }));
    assert.equal(response.status, 200);
    response = await account.POST(request("account", { op: "complete", purpose: "verify", token: verifyToken })); assert.equal(response.status, 403);
    response = await login.POST(request("login", credentials)); assert.equal(response.status, 200);
    assert.equal(response.changes[0][0], "set"); jar = response.changes[0][2];
    assert.deepEqual(response.changes[0][3], { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 43200 });
    assert.equal((await body(await login.GET())).email, credentials.email);
    pass("unverified login denied; actual verification is one-use; normal sign-in and cookie validation succeed");
    clock += 61000;
    response = await account.POST(request("account", { op: "request", purpose: "reset", email: credentials.email }));
    assert.equal(response.status, 200); assert.equal(provider.length, 2);
    const resetToken = decodeURIComponent(provider[1].body.text.match(/#reset=([^\s]+)/)[1]);
    response = await account.POST(request("account", { op: "complete", purpose: "reset", token: resetToken, password: "new-fictional-wire-password" }));
    assert.equal(response.status, 200); assert.equal((await body(await login.GET())).email, null);
    response = await login.POST(request("login", credentials)); assert.equal(response.status, 401);
    response = await login.POST(request("login", { ...credentials, password: "new-fictional-wire-password" })); assert.equal(response.status, 200);
    jar = response.changes[0][2]; assert.equal((await body(await login.GET())).email, credentials.email);
    pass("actual recovery RPC changes password; old password and old cookie fail, new normal sign-in succeeds");
    afterVerified = row => {
      row.hash = derive("third-fictional-wire-password", row.salt);
      const security = JSON.parse(row.security); security.credentialVersion++; row.security = JSON.stringify(security);
    };
    response = await login.POST(request("login", { ...credentials, password: "new-fictional-wire-password" }));
    assert.equal(response.status, 401); assert.equal(response.changes.length, 0);
    response = await login.POST(request("login", { ...credentials, password: "third-fictional-wire-password" })); assert.equal(response.status, 200);
    pass("reset winning between legacy password check and epoch read cannot mint a new session with the old password");
    const before = sqlTrace.length;
    response = await backendRoute.POST(new Request("https://backend-fictional.invalid/api/campaign-platform", { method: "POST",
      headers: { authorization: `Bearer ${process.env.PORTAL_WRITE_SECRET}`, "content-type": "application/json" }, body: JSON.stringify({ action: "accountLifecycle", command: { op: "issue", email: credentials.email, purpose: "reset" }, actor: credentials.email }) }));
    assert.equal(response.status, 400); assert.equal(sqlTrace.length, before);
    response = await login.DELETE(new Request("https://internal.invalid:3000/api", { method: "DELETE", headers: { host: "launch-fictional.vercel.app", origin: "https://foreign.invalid" } }));
    assert.equal(response.status, 403); assert.equal(response.changes.length, 0);
    response = await login.DELETE(new Request("https://internal.invalid:3000/api", { method: "DELETE", headers: { host: "launch-fictional.vercel.app", origin: approval.origin } }));
    assert.equal(response.status, 200); assert.deepEqual(response.changes, [["delete", "catapult_cp_session"]]);
    pass("receiver exact-key guard and accepted bodyless internal-port account Origin guard remain intact");
    assert.ok(sqlTrace.some(t => t.startsWith("UPDATE ")));
    console.log(`Paired account wire: ${groups} groups passed. SQL is a statement-checked fictional adapter, not an engine test. No real sockets or mail.`);
  } finally { Date.now = oldNow; }
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
