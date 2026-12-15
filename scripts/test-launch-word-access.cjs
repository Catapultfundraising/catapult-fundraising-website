// Real downloadTable + real access-lease owner. Only asynchronous document rendering/DOM is fictional.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), Module = require("node:module"), ts = require("typescript");
function load(file, mocks = {}) {
  file = path.resolve(file); const m = new Module(file, module); m.filename=file; m.paths=module.paths;
  m.require = name => name in mocks ? mocks[name] : Module.prototype.require.call(m,name);
  m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"), {fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText,file);
  return m.exports;
}
const access=load("lib/campaign-platform/client-access.ts");
let rendered=0, emit=0, release;
const report={launchWordBlob:async table=>{rendered++;assert.equal(table.rows[0][0],250000);return new Promise(resolve=>release=()=>resolve(new Blob(["fictional document"])))}};
const exportsOwner=load("lib/demo-dashboard/export.tsx",{
  "@/lib/campaign-platform/client-access":access,
  "@/lib/campaign-platform/us-currency":{launchMoneyText:s=>s},
  "@/lib/campaign-platform/onboarding":{},
  "@/lib/campaign-platform/report-brand":{},
  "@/lib/campaign-platform/report-word":report,
  "./data":{DEMO_ORG_LABEL:"Fictional demo"}
});
const anchors=[];
global.document={createElement:()=>{const a={click:()=>emit++,remove:()=>{}};anchors.push(a);return a},body:{appendChild:()=>{}}};
global.URL={createObjectURL:()=> "blob:fictional",revokeObjectURL:()=>{}};
// Don't keep this test process alive for delayed object-URL cleanup.
const originalTimer=global.setTimeout;global.setTimeout=(fn,ms)=>{const t=originalTimer(fn,ms);t.unref();return t};
const table={brand:{launch:true,org:"Fictional client"},title:"Gift Chart",cols:[{label:"Amount",money:true}],rows:[[250000]]};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 let remove=access.installCampaignGuard(async()=>false);
 await assert.rejects(exportsOwner.downloadTable(table,"docx"));assert.equal(rendered,0);assert.equal(emit,0);remove();
 remove=access.installCampaignGuard(async()=>true);
 let pending=exportsOwner.downloadTable(table,"docx");await tick();assert.equal(rendered,1);
 const swap=access.installCampaignGuard(async()=>true);release();await assert.rejects(pending);assert.equal(emit,0,"account/campaign lease change blocks final emission");remove();swap();
 let allowed=true;remove=access.installCampaignGuard(async()=>allowed);
 pending=exportsOwner.downloadTable(table,"docx");await tick();allowed=false;release();await assert.rejects(pending);assert.equal(emit,0,"revocation during generation blocks emission");remove();
 remove=access.installCampaignGuard(async()=>true);
 pending=exportsOwner.downloadTable(table,"docx");await tick();release();await pending;assert.equal(emit,1);assert.equal(anchors[0].download,"Gift Chart.docx");remove();
 await assert.rejects(exportsOwner.downloadTable({...table,brand:undefined},"docx"));assert.equal(emit,1,"generic demo never acquires Word surface");
 console.log("PASS Word download owner: initial denial, swapped campaign/account lease, revoked async export, current reader emission, unchanged numeric input, Launch-only scope.");
})().catch(e=>{console.error(e);process.exitCode=1});
