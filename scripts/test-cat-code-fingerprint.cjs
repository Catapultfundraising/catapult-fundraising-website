// Fictional policy data and temporary checkout only. No provider or private data IO.
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const assert = require("node:assert/strict"), ts = require("typescript");
require.extensions[".ts"] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, "utf8"),
  {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017}}).outputText, f);
const {employeeAdvicePolicy: p, EMPLOYEE_ADVICE_CONTRACT: c} = require("../lib/dashboard-cat/shared-advice.ts");
const {knowledgeHash: h, bytesHash} = require("../lib/shared-advice/approved-knowledge.ts");
const now = 1800000000000, old = "a".repeat(40), current = "b".repeat(40), fingerprint = "c".repeat(64);
const enc = v => Buffer.from(JSON.stringify(v));
const passages = [{id:h("id"), source:h("source"), sourceVersion:h("version"), title:"Fictional stewardship",
  category:"Stewardship", text:"Thank supporters promptly.", textHash:h("Thank supporters promptly.")}];
const artifact = p.publishPassages(passages, {kind:c.reviewKind, artifactKind:"passages", policy:c.policy,
  audience:c.audience, candidateHash:h(passages), sourceVersions:[h("version")], approved:true,
  redactionsResolved:true, revoked:false, expiresAt:now+10000}, now), bytes = enc(artifact);
const manifest = releases => {
  const b = {kind:c.manifestKind, policy:c.policy, audience:c.audience, issuedAt:now-1, expiresAt:now+9000,
    releases, artifacts:[{hash:bytesHash(bytes), bytes:bytes.length, count:1}], revokedSources:[]};
  return {...b, revision:h(b)};
};
let count = 0;
async function test(name, fn) { await fn(); count++; console.log(`PASS ${name}`); }
async function main() {
  await test("old SHA plus correct CAT fingerprint authorizes a new deployment; recheck still applies", async () => {
    let active = manifest([old, fingerprint]);
    const retrieve = p.createApprovedKnowledge(async file => file.endsWith("active.json") ? enc(active) : bytes,
      current, () => now, fingerprint);
    const r = await retrieve("Thank supporters");
    assert.equal(r.state, "available"); assert.equal(r.approvedCount, 1); assert.equal(await r.recheck(), true);
    active = manifest([old, "d".repeat(64)]);
    assert.equal(await r.recheck(), false); assert.equal((await retrieve("Thank supporters")).state, "unavailable");
  });
  await test("wrong fingerprint and SHA, missing fingerprint, malformed and duplicate identities fail closed", async () => {
    for (const fp of [undefined, null, "", "not-a-fingerprint", [fingerprint], "d".repeat(64)]) {
      const r = p.createApprovedKnowledge(async file => file.endsWith("active.json") ? enc(manifest([old,fingerprint])) : bytes,
        current, () => now, fp);
      assert.equal((await r("thanks")).state, "unavailable");
    }
    for (const releases of [[old,"anything"], [old,[fingerprint]], [old,fingerprint,fingerprint], [old,"C".repeat(64)]])
      assert.throws(() => p.validateManifest(manifest(releases), current, now, fingerprint));
    assert.throws(() => p.validateManifest(manifest([old]), [old], now));
  });
  await test("legacy SHA and Launch audience remain separately authorized", () => {
    assert.equal(p.validateManifest(manifest([current]), current, now).audience, c.audience);
    const {launchAdvicePolicy: launch, LAUNCH_ADVICE_CONTRACT: lc} = require("../lib/shared-advice/launch-policy.ts");
    const b = {...manifest([current]), kind:lc.manifestKind, policy:lc.policy, audience:lc.audience};
    delete b.revision;
    const m = {...b, revision:h(b)};
    assert.equal(launch.validateManifest(m, current, now).audience, lc.audience);
    assert.throws(() => launch.validateManifest(manifest([current,fingerprint]), current, now, fingerprint));
    assert.throws(() => p.validateManifest(m, current, now, fingerprint));
  });
  const {catCodeFingerprint: compute} = require("./cat-code-fingerprint.cjs");
  await test("real graph covers six routes, shared code, bundled knowledge and dependency/config owners, not blog/testimonials", () => {
    const actual = compute(), files = actual.files;
    assert.match(actual.fingerprint, /^[a-f0-9]{64}$/);
    assert.equal(files.filter(f => /^app\/api\/[^/]+-data-assistant\/route.ts$/.test(f)).length, 6);
    for (const file of ["lib/dashboard-cat/service.server.ts", "lib/dashboard-cat/website-knowledge.json",
      "components/dashboard-cat.tsx", "lib/shared-advice/launch-policy.ts", "lib/portal-v2/server.ts",
      "middleware.ts", "package.json", "package-lock.json", "next.config.js", "tsconfig.json",
      "scripts/cat-code-fingerprint.cjs"]) assert.ok(files.includes(file), file);
    assert.ok(!files.some(f => f.startsWith("app/blog/") || f.startsWith("public/") || f === "lib/posts.ts" || f === "lib/testimonials.ts"));
    assert.equal(compute().fingerprint, actual.fingerprint);
  });
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cat-fingerprint-"));
  const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(root,file)), {recursive:true}); fs.writeFileSync(path.join(root,file),text); };
  try {
    write("package.json", "{}"); write("package-lock.json", "{}");
    write("tsconfig.json", JSON.stringify({compilerOptions:{allowJs:true, paths:{"@/*":["./*"]}},include:["**/*.ts","**/*.tsx"]}));
    write("scripts/cat-code-fingerprint.cjs", fs.readFileSync(path.join(__dirname,"cat-code-fingerprint.cjs")));
    write("lib/shared-advice/a.ts", 'export {value} from "../dep";');
    write("lib/dep.ts", 'export const value = 1;');
    write("lib/dashboard-cat/a.ts", 'import "@/lib/shared-advice/a";');
    write("components/dashboard-cat.tsx", 'export default function Cat(){return null}');
    write("app/api/example-data-assistant/route.ts", 'export * from "@/lib/dashboard-cat/a";');
    write("app/blog/article/page.tsx", 'export default "Blog";');
    await test("CAT edits/additions and transitive imports change identity, blog edits/additions do not", () => {
      const baseline = compute(root).fingerprint;
      write("app/blog/article/page.tsx", 'export default "Changed blog";'); write("app/blog/new/page.tsx", 'export default "New blog";');
      assert.equal(compute(root).fingerprint, baseline);
      write("lib/dashboard-cat/a.ts", 'import "@/lib/shared-advice/a"; // changed');
      assert.notEqual(compute(root).fingerprint, baseline);
      const changed = compute(root).fingerprint; write("lib/dep.ts", 'export const value = 2;');
      assert.notEqual(compute(root).fingerprint, changed);
      const next = compute(root).fingerprint; write("lib/dashboard-cat/new.json", "{}");
      assert.notEqual(compute(root).fingerprint, next);
    });
    await test("Launch graph, literal dynamic import/require/type imports, and unresolved/nonliteral imports", () => {
      write("app/api/campaign-platform/assistant/route.ts", 'import "@/lib/launch";');
      write("lib/launch.ts", 'import type {T} from "./types"; export const a=import("./dynamic"); const b=require("./required");');
      write("lib/types.ts", 'export type T = string;'); write("lib/dynamic.ts", 'export default 1;'); write("lib/required.js", 'module.exports = 1;');
      const files = compute(root).files;
      for (const file of ["lib/launch.ts","lib/types.ts","lib/dynamic.ts","lib/required.js"]) assert.ok(files.includes(file),file);
      const old = compute(root).fingerprint; write("lib/launch.ts", 'import "@/lib/types";');
      assert.notEqual(compute(root).fingerprint, old);
      write("lib/launch.ts", 'import "./missing";'); assert.throws(()=>compute(root), /Unresolved CAT import/);
      write("lib/launch.ts", 'const name="./types"; import(name);'); assert.throws(()=>compute(root), /Nonliteral CAT module load/);
    });
  } finally { fs.rmSync(root, {recursive:true,force:true}); }
  console.log(`${count}/${count} CAT fingerprint checks passed`);
}
main().catch(error => {console.error(error); process.exitCode=1;});
