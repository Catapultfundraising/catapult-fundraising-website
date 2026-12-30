// Actual coordinator, fictional service port and bridge only. No network or credentials.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const ts = require("typescript"), Module = require("node:module"), load = Module._load;
require.extensions[".ts"] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, "utf8"), {
  fileName: f, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 },
}).outputText, f);
Module._load = function(n, p, main) {
  if (n === "server-only") return {};
  return load.call(this, n, p, main);
};
const { LaunchServicesCoordinator } = require(path.join(process.cwd(), "lib/campaign-platform/services-coordinator.server.ts"));
const originalNow = Date.now;
const actor = { email: "fictional@example.invalid", tenantId: "fictional" };
const ref = { tenantId: "fictional", id: "fictional-campaign" };
let now = 1000, sends, recoveries, ambiguous, applications;
const claim = expiresAt => ({
  key: "fictional-request-key", binding: {}, quote: { expiresAt }, scopeDigest: "fictional", intake: {},
});
async function run({ expiry = 2000, context = async () => {}, recover = false, submit } = {}) {
  sends = recoveries = ambiguous = applications = 0;
  const service = {
    claim: async () => claim(expiry),
    bridgeContext: context,
    ambiguous: async () => { ambiguous++; },
    applyUpdate: async (_s, _ref, _id, update) => { applications++; return update; },
  };
  const bridge = {
    submitOnce: async () => { sends++; return submit ? submit() : { status: "processing" }; },
    findByRequestKey: async () => { recoveries++; return { status: "processing" }; },
  };
  return new LaunchServicesCoordinator(service, { enabled: true, allowDispatch: true, bridge })
    .dispatch(actor, ref, "fictional-request", recover);
}
(async () => {
  Date.now = () => now;
  // Deferred authoritative context returns at/after expiry. No submit may follow it.
  for (const after of [2000, 2001]) {
    now = 1000;
    let release, entered;
    const inside = new Promise(r => { entered = r; });
    const pending = run({ context: () => new Promise(r => { release = r; entered(); }) });
    await inside; now = after; release();
    await assert.rejects(pending, e => e.code === "unavailable");
    assert.equal(sends, 0, "expired quote must not reach submitOnce");
    assert.equal(ambiguous, 1, "retain the original claim for reconciliation, never retry");
    assert.equal(applications, 0);
  }
  console.log("PASS deferred context expiry/equality, zero submission, retained claim");
  for (const expiry of [NaN, Infinity, "2000", null, 2000.5]) {
    now = 1000;
    await assert.rejects(run({ expiry }), e => e.code === "unavailable");
    assert.equal(sends, 0);
  }
  console.log("PASS malformed expiry fails closed");
  now = 1000;
  await run(); assert.equal(sends, 1); assert.equal(applications, 1); assert.equal(ambiguous, 0);
  console.log("PASS valid quote submits once");
  now = 3000;
  await run({ expiry: 2000, recover: true });
  assert.equal(sends, 0); assert.equal(recoveries, 1); assert.equal(applications, 1);
  console.log("PASS expired quote still allows original-key read-only recovery");
  now = 1000;
  await run({ submit: async () => { now = 3000; return { status: "processing" }; } });
  assert.equal(sends, 1); assert.equal(applications, 1);
  console.log("PASS expiry after submit preserves returned receipt, no false unsent claim");
})().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { Date.now = originalNow; });
