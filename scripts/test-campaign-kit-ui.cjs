// Render actual controls and actual download lease; deferred fake PDF bytes only, no provider.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
const base=process.cwd(),load=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
let finishPdf;
Module._load=function(n,p,main){if(n==="@/lib/campaign-platform/kit-pdf")return {kitPdfBlob:()=>new Promise(r=>finishPdf=r)};if(n.startsWith("@/"))n=path.join(base,n.slice(2));return load.call(this,n,p,main)};
const React=require("react"),{JSDOM}=require("jsdom"),dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview"});
for(const k of ["window","document","navigator","HTMLElement","Event","MouseEvent"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;window.confirm=()=>true;
let emitted=0;URL.createObjectURL=()=>{emitted++;return "blob:fictional"};URL.revokeObjectURL=()=>{};
const act=React.act,h=React.createElement,{createRoot}=require("react-dom/client"),root=createRoot(document.getElementById("root"));
const {withInfo}=require(base+"/lib/campaign-platform/campaign-info.ts"),{CampaignKitPanel}=require(base+"/components/campaign-kit-panel.tsx");
const {installCampaignGuard}=require(base+"/lib/campaign-platform/client-access.ts");
let info=withInfo({orgName:"Fictional UI Fund"}),readOnly=false,scope="A",writes=0;
function render(){root.render(h(CampaignKitPanel,{key:scope,info,goal:2500000,donors:[],campaignId:scope,ownerTenant:"fictional",readOnly,onInfo:i=>{writes++;info=i;render()},onGoal:()=>{throw Error("no goal mutation")}}))}
const button=t=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent===t);
async function click(t){const b=button(t);assert.ok(b,t);await act(async()=>b.dispatchEvent(new MouseEvent("click",{bubbles:true})))}
(async()=>{
 installCampaignGuard(async()=>true);await act(async()=>render());
 assert.match(document.body.textContent,/No next actions yet/);await click("Add next action");
 assert.equal(info.kit.actions.length,1);assert.equal(info.kit.actions[0].owner,"");assert.equal(info.kit.actions[0].due,"");assert.equal(info.kit.actions[0].status,"not_started");
 await click("Record review and kit version");assert.equal(info.kit.versions.length,1);
 await act(async()=>{info={...info,need:"Changed supplied need"};render()});assert.match(document.body.textContent,/need changed/);
 const before=writes;readOnly=true;await act(async()=>render());assert.ok(button("Add next action").disabled);assert.ok(button("Record review and kit version").disabled);assert.equal(writes,before);
 // Viewer exports remain allowed, but stale account/campaign leases cannot emit bytes.
 await click("Download board PDF");assert.equal(typeof finishPdf,"function");
 installCampaignGuard(async()=>true);scope="B";await act(async()=>render());
 await act(async()=>finishPdf(new Blob(["fictional"])));assert.equal(emitted,0);assert.equal(writes,before);
 // Current permission revocation after preparation blocks emission too.
 let allowed=true;installCampaignGuard(async()=>allowed);await click("Download board PDF");allowed=false;
 await act(async()=>finishPdf(new Blob(["fictional"])));assert.equal(emitted,0);assert.match(document.body.textContent,/Could not prepare the packet or confirm current permission/);
 await act(async()=>root.unmount());console.log("PASS actual kit controls: defaults, version change comparison, viewer mutations disabled, campaign-switch and revoked deferred export emits0; no source or money mutation.");
})().catch(e=>{console.error(e);process.exitCode=1});
