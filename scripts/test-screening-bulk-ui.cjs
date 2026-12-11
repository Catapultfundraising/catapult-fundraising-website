// Render the actual panel with deferred fictional responses; no network.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module");
const ts=require("typescript"),React=require("react"),{JSDOM}=require("jsdom");
const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview"});
for(const k of ["window","document","navigator","HTMLElement","Event","MouseEvent","FormData"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {createRoot}=require("react-dom/client"),act=React.act,h=React.createElement,root=createRoot(document.getElementById("root"));
const file=path.join(process.cwd(),"components/campaign-screening.tsx"),m=new Module(file,module);m.filename=file;m.paths=module.paths;
m.require=n=>n==="@/lib/gift-chart"?{formatDollars:n=>`$${n}`} : require(n);
m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,file);
const Panel=m.exports.CampaignScreeningPanel;
const campaign={id:"A",access:{tenantId:"fictional-owner",role:"staff",owner:false},constituents:[{cptid:100001,name:"Fictional Anne",recordKey:"a"}]};
const calls=[];let denied=0,reviewed=0;
global.fetch=(url,init)=>new Promise(resolve=>calls.push({url,body:JSON.parse(init.body),resolve}));
const props=c=>({campaign:c,onDenied:()=>denied++,onReviewed:()=>reviewed++});
const button=text=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent===text);
async function click(el){assert.ok(el);await act(async()=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})))}
async function reply(index,status,json){await act(async()=>calls[index].resolve({status,ok:status>=200&&status<300,json:async()=>json}))}
(async()=>{
 await act(async()=>root.render(h(Panel,{...props(campaign),key:"A"})));
 assert.equal(calls.length,0);assert.match(document.body.textContent,/not activated/);
 await click(button("Check screening status / reload history"));assert.equal(calls.length,1);
 assert.deepEqual(calls[0].body,{op:"list",ref:{tenantId:"fictional-owner",id:"A"}});
 await reply(0,503,{error:"Screening is not activated. No provider request was sent."});
 assert.match(document.body.textContent,/No provider request was sent/);assert.equal(document.querySelectorAll("select").length,0);
 await click(button("Check screening status / reload history"));
 await reply(1,200,{requests:[]});assert.ok(button("Prepare selected identity (no provider call)").disabled);
 const select=document.querySelector("select");
 await act(async()=>{select.value="100001";select.dispatchEvent(new Event("change",{bubbles:true}))});
 await click(button("Prepare selected identity (no provider call)"));
 assert.deepEqual(calls[2].body,{op:"prepare",cptid:100001,ref:{tenantId:"fictional-owner",id:"A"}});
 await act(async()=>root.render(h(Panel,{...props({...campaign,id:"B"}),key:"B"})));
 await reply(2,403,{error:"Old A denial"});assert.equal(denied,0);assert.equal(reviewed,0);
 assert.doesNotMatch(document.body.textContent,/Old A denial/);
 await click(button("Check screening status / reload history"));
 await reply(3,403,{error:"Current B denied"});assert.equal(denied,1);
 await act(async()=>root.render(h(Panel,{...props({...campaign,access:{...campaign.access,role:"viewer"}}),key:"viewer"})));
 assert.equal(document.querySelectorAll("button").length,0);assert.equal(calls.length,4);
 await act(async()=>root.render(h(Panel,{...props({...campaign,access:{...campaign.access,role:"administrator"}}),key:"bulk"})));
 await click(button("Load whole-file plan & allowance"));assert.equal(calls[4].body.op,"bulkList");
 const bulk={runtimeActivated:false,usage:{accepted:2000,pendingReconciliation:0,reserved:2000,excessReserved:0},batch:{
  id:"fictionalbatch",state:"paused",quote:{digest:"fictionalquote",newProspects:2,quantity:2,totalCents:80},
  progress:{"no-match":2000,queued:2},consent:null,
  items:Array.from({length:31},(_,i)=>({cptid:100001+i,status:"queued",requestId:"fictionalrequest"+i}))}};
 await reply(4,200,bulk);assert.match(document.body.textContent,/2,000/);assert.match(document.body.textContent,/\$0.80/);
 assert.match(document.body.textContent,/Runtime not activated/);assert.match(document.body.textContent,/Showing the first 30/);
 assert.equal(button("Resume approved runtime").disabled,true);
 const form=Array.from(document.querySelectorAll("form")).find(f=>f.textContent.includes("Save administrator quantity approval"));
 await act(async()=>form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 assert.deepEqual(calls[5].body,{op:"bulkConsent",digest:"fictionalquote",quantity:2,totalCents:80,confirmed:true,ref:{tenantId:"fictional-owner",id:"A"}});
 await reply(5,200,{approved:true,charged:false});assert.equal(calls[6].body.op,"bulkList");await reply(6,200,bulk);
 assert.match(document.body.textContent,/No customer charge/);
 await click(button("Load whole-file plan & allowance"));await reply(7,200,{...bulk,runtimeActivated:true});
 assert.equal(button("Resume approved runtime").disabled,false);
 assert.equal(document.querySelector("summary").textContent,"DonorSearch screening");
 assert.match(document.body.textContent,/separately scheduled server runner/);
 assert.match(document.querySelector('[role="status"]').textContent,/Reload this plan/);
 await click(button("Resume approved runtime"));assert.equal(calls[8].body.op,"bulkResume");
 await reply(8,200,{state:"running"});assert.equal(calls[9].body.op,"bulkList");
 await reply(9,200,{...bulk,runtimeActivated:true,batch:{...bulk.batch,state:"running"}});
 assert.match(document.body.textContent,/running/);
 await click(button("Pause before next submission"));assert.equal(calls[10].body.op,"bulkPause");
 await act(async()=>root.render(h(Panel,{...props({...campaign,id:"C"}),key:"C"})));
 await reply(10,403,{error:"Stale bulk denial"});assert.equal(denied,1);assert.doesNotMatch(document.body.textContent,/Stale bulk denial/);
 await act(async()=>root.unmount());
 console.log("PASS rendered bulk panel: no opening side effects, provider-off paused preparation, exact numeric $0.80 administrator consent body, full-file counts/30-person window, no runtime button while off, active scoped runtime/resume/reload copy, pause exact scope and stale-denial suppression; legacy staff/viewer gates retained.");
})().catch(e=>{console.error(e);process.exitCode=1});
