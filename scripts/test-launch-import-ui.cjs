const fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),assert=require("node:assert/strict"),ts=require("typescript"),React=require("react"),{JSDOM}=require("jsdom");
const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview"});
for(const k of ["window","document","navigator","HTMLElement","HTMLInputElement","HTMLSelectElement","Event","MouseEvent","FormData"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const resolve=Module._resolveFilename;Module._resolveFilename=function(n,p,...r){return resolve.call(this,n.startsWith("@/")?path.join(process.cwd(),n.slice(2)):n,p,...r)};
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,f);
const {CampaignImportData,CampaignProfileReview}=require("../components/campaign-import-data.tsx"),{installCampaignGuard}=require("../lib/campaign-platform/client-access.ts"),{createRoot}=require("react-dom/client");
const root=createRoot(document.getElementById("root")),act=React.act,h=React.createElement;
let changed,clicks=0;URL.createObjectURL=()=>"blob:fictional";URL.revokeObjectURL=()=>{};dom.window.HTMLAnchorElement.prototype.click=()=>clicks++;
const campaign={id:"A",gifts:[{donor:"Fictional Anne",amount:50,kind:"gift"}],name:"Fictional",constituents:[{cptid:100001,recordKey:"stable",name:"Fictional Anne",state:"NV",profile:{first:"Anne",last:"Example",zip:"00001-1234",interest:"Original fact"},annualGiving:[{fiscalYear:"2024",amount:1000,raw:"1000",column:"FY2024"}]}],sourceImports:[{raw:"Original,unmapped\r\nfact,data\r\n",headers:["Original","unmapped"],mapping:{}}]};
const button=s=>[...document.querySelectorAll("button")].find(b=>b.textContent===s);
async function click(el){assert.ok(el);await act(async()=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})))}
async function render(c=campaign,readOnly=false,key="A",saving=false){await act(async()=>root.render(h(CampaignImportData,{key,campaign:c,readOnly,saving,onChange:t=>changed=t})))}
(async()=>{
await render();await act(async()=>{const select=document.querySelector("select");select.value="100001";select.dispatchEvent(new Event("change",{bubbles:true}))});
assert.match(document.body.textContent,/2024/);assert.match(document.body.textContent,/\$1,000/);assert.match(document.body.textContent,/Original fact/);
const input=document.querySelector('input[name="first"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(input,"Reviewed Anne");
await act(async()=>document.querySelector("form").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
assert.equal(changed.constituents[0].profile.first,"Reviewed Anne");assert.equal(changed.constituents[0].identityHistory[0].profile.first,"Anne");assert.deepEqual(changed.gifts,campaign.gifts);assert.equal(changed.constituents[0].profile.zip,"00001-1234");
console.log("PASS actual profile review/select/manual identity correction controls preserve original history/ZIP and money");
await render(campaign,false,"pending-save",true);await act(async()=>{const select=document.querySelector("select");select.value="100001";select.dispatchEvent(new Event("change",{bubbles:true}))});assert.equal(button("Save reviewed identity corrections").disabled,true);assert.match(document.body.textContent,/Wait for the current account save/);
console.log("PASS pending account save blocks a correction atop unconfirmed imported identity");
await render(changed,true,"viewer");assert.equal(document.querySelectorAll("form").length,0);installCampaignGuard(async()=>true);
await click(button("Download original source 1"));assert.equal(clicks,1);
console.log("PASS viewer has no identity edit form; authorized original-source export uses actual lease");
let finish;const pending=new Promise(r=>finish=r);installCampaignGuard(()=>pending);
await click(button("Download original source 1"));installCampaignGuard(async()=>true);await render({...campaign,id:"B"},true,"B");
await act(async()=>finish(true));assert.equal(clicks,1);
installCampaignGuard(async()=>false);await click(button("Download original source 1"));assert.equal(clicks,1);assert.match(document.body.textContent,/download blocked/);
console.log("PASS deferred old-scope and current-denied source exports emit no file");
let checked=false;await act(async()=>root.render(h(CampaignProfileReview,{differences:[{person:"Fictional",field:"first",saved:"Anne",incoming:"Other",protected:true}],confirmed:false,onConfirm:v=>checked=v})));
await click(document.querySelector('input[type="checkbox"]'));assert.equal(checked,true);assert.match(document.body.textContent,/Protected manual value stays/);
await act(async()=>root.unmount());console.log("PASS actual difference-review confirmation and protected-value notice");
})().catch(e=>{console.error(e);process.exitCode=1});
