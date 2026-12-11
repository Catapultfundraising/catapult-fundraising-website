// Real host with deferred fictional HTTP; unrelated heavy panels are small observation ports.
const fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),assert=require("node:assert/strict"),ts=require("typescript"),React=require("react"),{JSDOM}=require("jsdom");
const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview"});
for(const k of ["window","document","navigator","HTMLElement","HTMLInputElement","HTMLSelectElement","Event","MouseEvent","location","history","localStorage"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {createRoot}=require("react-dom/client"),h=React.createElement,act=React.act;
let root,requests=[],onboarding=[];
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
global.fetch=(url,options={})=>{const wait=defer(),q={url,method:options.method||"GET",body:options.body?JSON.parse(options.body):null,wait,used:false};requests.push(q);return wait.promise};
const empty=()=>null;
const mocks={
 "next/image":{__esModule:true,default:empty},
 "@/components/site-footer":{SiteFooter:empty},
 "@/lib/gift-chart":{formatDollars:String},
 "@/lib/campaign-platform/tenant":{GIFT_FIELDS:[],SAMPLE_GIFTS_CSV:"",TEMPLATE_CSV:"",autoMap:()=>({}),buildDashboard:()=>({raised:0})},
 "@/components/campaign-team":{CampaignTeam:empty,accessRequest:async()=>({})},
 "@/lib/campaign-platform/client-access":{installCampaignGuard:()=>()=>{},authorizeCampaignDownload:async()=>async()=>{}},
 "@/components/campaign-assistant":{CampaignEdge:empty},
 "@/components/campaign-onboarding":{CampaignOnboarding:props=>{onboarding.push(props);return h("section",{"data-editable-setup":""},h("button",{onClick:()=>props.onChange({...props.tenant,info:{...props.tenant.info,setup:{...props.tenant.info.setup,logo:"fictional-logo-retained"}}})},"Set fictional logo"),h("span",{"data-logo":""},props.tenant.info.setup.logo||""))}},
 "@/components/campaign-opportunities":{CampaignOpportunities:()=>h("div",{"data-opportunities":""})},
 "@/components/campaign-screening":{CampaignScreeningPanel:empty},
 "@/components/campaign-import-data":{CampaignImportData:empty,CampaignProfileReview:empty},
 "@/lib/campaign-platform/import-data":{annualFields:()=>[],captureImport:x=>x},
 "@/components/campaign-services":{CampaignServicesPanel:empty},
 "@/components/campaign-reconciliation":{CampaignReconciliation:empty},
 "@/lib/campaign-platform/onboarding":{campaignSizeError:()=>null},
 "@/lib/campaign-platform/campaign-info":{withInfo:x=>x},
 "@/components/demo-data-dashboard":{DemoDataDashboard:()=>h("div",{"data-dashboard":""})},
 "@/lib/campaign-platform/adapter":{tenantToDonors:()=>[]},
 "@/lib/campaign-platform/identity":{withIdentities:x=>x},
 "@/lib/campaign-platform/refresh":{reviewRefresh:()=>null},
 "@/lib/campaign-platform/enrich":{enrichTenant:async x=>x,sampleProvider:{}},
 "@/lib/campaign-platform/screening-source":{preserveReviewedScreening:(_,body)=>body},
};
const file=path.resolve(process.argv[2]||"components/campaign-platform-preview.tsx"),m=new Module(file,module);m.filename=file;m.paths=module.paths;
m.require=name=>name in mocks?mocks[name]:Module.prototype.require.call(m,name);
m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,file);
const Host=m.exports.CampaignPlatformPreview;
const flush=fn=>act(async()=>{if(fn)await fn()});
const button=label=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent===label);
async function click(label){const b=button(label);assert.ok(b,"missing "+label);assert.equal(b.disabled,false,label+" disabled");await flush(()=>b.dispatchEvent(new MouseEvent("click",{bubbles:true})))}
function take(url,method="GET"){const q=requests.find(q=>!q.used&&q.url.endsWith(url)&&q.method===method);assert.ok(q,`missing ${method} ${url}`);q.used=true;return q}
async function reply(q,body,status=200){await flush(()=>q.wait.resolve({ok:status>=200&&status<300,status,json:async()=>body}))}
async function mount(signed=true){requests=[];onboarding=[];localStorage.clear();root=createRoot(document.getElementById("root"));await flush(()=>root.render(h(Host)));await reply(take("/login"),{email:signed?"initial-save@example.invalid":null});if(signed)await reply(take("/campaigns"),{campaigns:[]})}
async function cleanup(){await flush(()=>root.unmount());root=null}
const noEdits=()=>{assert.equal(!!document.querySelector("[data-editable-setup]"),false,"no editable setup before initial ownership save/reload");assert.equal(!!document.querySelector("[data-opportunities]"),false,"no alternate early mutation panel");assert.equal(!!document.querySelector("[data-dashboard]"),false,"cannot bypass gate into dashboard");assert.equal(!!button("Create campaign & start setup (no donor file yet)"),false,"no second-create control");};
(async()=>{
 await mount();await click("Create campaign & start setup (no donor file yet)");
 const save=take("/campaigns","POST");noEdits();assert.match(document.body.textContent,/Confirming your new campaign/);assert.equal(button("Saving new campaign…").disabled,true);
 await reply(save,{tenantId:"fictional-owner"});const list=take("/campaigns");noEdits();
 const saved={...save.body,access:{tenantId:"fictional-owner",role:"administrator",owner:true}};
 await reply(list,{campaigns:[saved]});assert.ok(document.querySelector("[data-editable-setup]"));
 await click("Set fictional logo");assert.equal(document.querySelector("[data-logo]").textContent,"fictional-logo-retained");
 await click("Settings & account");await click("Save campaign");const logoSave=take("/campaigns","POST");
 assert.equal(logoSave.body.info.setup.logo,"fictional-logo-retained");await reply(logoSave,{tenantId:"fictional-owner"});
 assert.equal(document.querySelector("[data-logo]").textContent,"fictional-logo-retained");await cleanup();
 await mount();await click("Create campaign & start setup (no donor file yet)");
 const failed=take("/campaigns","POST");await reply(failed,{error:"fictional initial failure"},500);noEdits();assert.ok(button("Retry same campaign save"));assert.equal(button("Retry same campaign save").disabled,false);
 await click("Retry same campaign save");const retry=take("/campaigns","POST");assert.equal(retry.body.id,failed.body.id,"retry never creates another campaign ID");assert.deepEqual(retry.body,failed.body);
 await reply(retry,{tenantId:"fictional-owner"});await reply(take("/campaigns"),{campaigns:[{...retry.body,access:{tenantId:"fictional-owner",role:"administrator",owner:true}}]});assert.ok(document.querySelector("[data-editable-setup]"));await cleanup();
 await mount();await click("Create campaign & start setup (no donor file yet)");
 assert.match(document.body.textContent,/Session expiry or access denial clears the active campaign/);
 const denied=take("/campaigns","POST");assert.ok(localStorage.getItem("catapult-campaign-platform-preview:v1:initial-save@example.invalid"));
 await reply(denied,{error:"Fictional expired session"},401);
 assert.equal(!!document.querySelector("[data-editable-setup]"),false,"401 must not grant editing");assert.equal(!!document.querySelector('[aria-label="Initial campaign save"]'),false,"denied active campaign is cleared");
 assert.equal(localStorage.getItem("catapult-campaign-platform-preview:v1:initial-save@example.invalid"),null,"preserve secure browser recovery cleanup on denial");await cleanup();
 await mount();await click("Create campaign & start setup (no donor file yet)");
 const missing=take("/campaigns","POST");await reply(missing,{tenantId:"fictional-owner"});await reply(take("/campaigns"),{campaigns:[]});noEdits();assert.match(document.body.textContent,/could not confirm ownership/);assert.equal(button("Retry same campaign save").disabled,false);await cleanup();
 await mount();await click("Create campaign & start setup (no donor file yet)");const stale=take("/campaigns","POST");
 await click("Settings & account");await click("Sign out");await reply(take("/login","DELETE"),{});await reply(stale,{tenantId:"fictional-owner"});assert.equal(document.querySelector("[data-editable-setup]"),null,"late old-account save cannot open setup");assert.equal(requests.filter(q=>!q.used&&q.url.endsWith("/campaigns")).length,0);await cleanup();
 await mount(false);await click("Create campaign & start setup (no donor file yet)");assert.ok(document.querySelector("[data-editable-setup]"),"anonymous browser-only setup remains available");assert.equal(requests.some(q=>q.method==="POST"),false);await cleanup();
 console.log("PASS deferred initial save: no early setup/alternate editor, disabled in-flight retry, save+owner reload then editable logo, retained post-hydration edit, transient failure retry same ID, secure401 cleanup, missing ownership refusal, stale logout ignored, anonymous behavior preserved.");
})().catch(async e=>{console.error(e);if(root)await cleanup();process.exitCode=1}).finally(()=>dom.window.close());
