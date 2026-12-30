// Actual React controls + deliberately deferred responses; no hosted runtime or external network.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
const React=require("react"),{JSDOM}=require("jsdom");
const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview",pretendToBeVisual:true});
for(const k of ["window","document","navigator","HTMLElement","HTMLInputElement","HTMLSelectElement","Node","Event","MouseEvent"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {createRoot}=require("react-dom/client"),act=React.act,h=React.createElement,root=createRoot(document.getElementById("root"));
let guardChecks=0,denied=0;
const file=path.join(process.cwd(),"components/campaign-website-lifecycle.tsx"),m=new Module(file,module);m.filename=file;m.paths=module.paths;
const compile=f=>ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText;
const helperFile=path.join(process.cwd(),"lib/campaign-platform/website-lifecycle.ts"),helper=new Module(helperFile,module);helper.filename=helperFile;helper.paths=module.paths;helper._compile(compile(helperFile),helperFile);
m.require=function(n){
 if(n.endsWith("/campaign-hosting-controls"))return {CampaignHostingControls:()=>null}; // Independently rendered in test-launch-hosting-controls.cjs.
 if(n.endsWith("/client-access"))return {authorizeCampaignDownload:async()=>{guardChecks++;return async()=>{guardChecks++}}};
 if(n.endsWith("/website-lifecycle"))return helper.exports;
 return Module.prototype.require.call(this,n);
};
m._compile(compile(file),file);const Panel=m.exports.CampaignWebsiteLifecycle;
const source={},props={campaignId:"A",ownerTenant:"owner",administrator:true,scopeKey:"account-a/epoch1",source,onDenied:()=>denied++};
const saved={id:"a".repeat(20),sha256:"b".repeat(64),sourceDigest:"c".repeat(64),bytes:2000,reviewedBy:"fictional-admin@example.invalid",reviewedAt:100000,sourceCurrent:true,withdrawal:null};
const hist={revision:1,snapshots:[saved],addresses:[{id:"d".repeat(20),kind:"catapult-managed",value:"harbor-learning",by:saved.reviewedBy,at:100000,verification:"pending"}],rehearsals:[]};
const calls=[];
global.fetch=(url,init)=>new Promise((resolve,reject)=>{assert.equal(url,"/api/campaign-platform/website-review");calls.push({body:JSON.parse(init.body),resolve,reject})});
const button=text=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent===text);
async function click(el){assert.ok(el);await act(async()=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})))}
async function reply(i,status,json){await act(async()=>calls[i].resolve({status,ok:status>=200&&status<300,json:async()=>json}))}
async function render(p,key){await act(async()=>root.render(h(Panel,{...p,key})))}
async function change(el,value){assert.ok(el);await act(async()=>{Object.getOwnPropertyDescriptor(el instanceof window.HTMLSelectElement?window.HTMLSelectElement.prototype:window.HTMLInputElement.prototype,"value").set.call(el,value);el.dispatchEvent(new Event(el instanceof window.HTMLSelectElement?"change":"input",{bubbles:true}));})}
(async()=>{
 await render(props,"A");await click(button("Load / reload website history"));await reply(0,200,hist);
 assert.match(document.body.textContent,/NOT PUBLIC/);assert.match(document.body.textContent,/not reserved/i);
 await click(button("Load saved-page review preview"));
 await reply(1,200,{sourceDigest:saved.sourceDigest,revision:1,artifact:{html:"<!doctype html><html><head></head><body><a href='https://outside.invalid'>Give</a></body></html>",sha256:saved.sha256,bytes:2000}});
 const frame=document.querySelector("iframe");assert.equal(frame.getAttribute("sandbox"),"");assert.equal(frame.getAttribute("referrerpolicy"),"no-referrer");assert.match(frame.srcdoc,/default-src 'none'/);assert.doesNotMatch(frame.srcdoc,/<a\b/i);
 assert.equal(button("Save reviewed private snapshot").disabled,true);
 await click(Array.from(document.querySelectorAll("input[type=checkbox]"))[0]);await click(button("Save reviewed private snapshot"));
 assert.equal(calls[2].body.op,"create");assert.match(calls[2].body.requestId,/^[a-f0-9]{64}$/);assert.equal(calls[2].body.sha256,saved.sha256);assert.equal(calls[2].body.confirmed,true);
 await reply(2,200,{id:saved.id});await reply(3,200,hist);
 const selects=document.querySelectorAll("select");await change(selects[1],saved.id);await change(selects[2],hist.addresses[0].id);
 await click(document.querySelector("input[type=checkbox]"));await click(button("Simulate publish · private only"));
 assert.deepEqual(Object.keys(calls[4].body).sort(),["op","id","sha256","sourceDigest","addressRequestId","requestId","expectedRevision","confirmed","ref"].sort());
 assert.equal(calls[4].body.addressRequestId,hist.addresses[0].id);assert.equal(calls[4].body.op,"rehearse");
 await act(async()=>calls[4].reject(Error("Fictional network outcome unconfirmed")));
 assert.match(document.body.textContent,/Outcome unconfirmed/);
 await click(button("Retry exact unconfirmed request"));assert.deepEqual(calls[5].body,calls[4].body,"exact retry identity/content retained");
 await reply(5,200,{id:"e".repeat(20),visibility:"private-only"});await reply(6,200,{...hist,rehearsals:[{id:"e".repeat(20),snapshotId:saved.id,sourceCurrent:true,withdrawn:false}]});
 assert.match(document.body.textContent,/NOT PUBLIC/);assert.equal(guardChecks>=10,true);
 await click(document.querySelector("input[type=checkbox]"));assert.equal(document.querySelector("input[type=checkbox]").checked,true);
 await click(button("Select this review for withdrawal"));assert.equal(document.querySelector("input[type=checkbox]").checked,false,"selecting a review by adjacent withdrawal action resets exact rehearsal confirmation");
 // Pending old campaign data must disappear even when a caller reuses the same component key.
 await click(button("Load / reload website history"));await render({...props,campaignId:"B",scopeKey:"account-b/epoch2",source:{}},"B");await reply(7,200,hist);
 assert.doesNotMatch(document.body.textContent,/fictional-admin@example.invalid|harbor-learning/);
 await click(button("Load / reload website history"));await reply(8,403,{error:"Revoked"});
 assert.equal(denied,1);assert.doesNotMatch(document.body.textContent,/fictional-admin@example.invalid/);
 await render({...props,administrator:false},"staff");assert.equal(button("Load / reload website history"),undefined);
 await render(props,"A-again");await click(button("Load / reload website history"));
 await render({...props,source:{}},"A-again");await reply(9,200,hist);
 assert.doesNotMatch(document.body.textContent,/fictional-admin@example.invalid/,"same-campaign changed source cannot accept delayed history");
 await click(button("Load / reload website history"));await render({...props,administrator:false,scopeKey:"logged-out"},"signed-out");await reply(10,200,hist);
 assert.doesNotMatch(document.body.textContent,/fictional-admin@example.invalid/);
 await act(async()=>root.unmount());
 console.log("PASS lifecycle UI: real confirmation controls/exact commands/CSP iframe/private-only labels/exact ambiguous retry/pre+post guard/deferred switch/logout/source/denial/staff.");
})().catch(e=>{console.error(e);process.exitCode=1});
