// Rendered actual billing controls, deferred fictional HTTP. No provider, card, account or live operations.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module");
const ts=require("typescript"),React=require("react"),{JSDOM}=require("jsdom"),originalLoad=Module._load;
Module._load=function(n,p,main){if(n.startsWith("@/"))n=path.join(process.cwd(),n.slice(2));return originalLoad.call(this,n,p,main);};
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText,f);
const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview",pretendToBeVisual:true});
for(const k of ["window","document","navigator","HTMLElement","HTMLInputElement","Node","Event","MouseEvent"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.crypto=require("node:crypto").webcrypto;window.confirm=()=>true;
const {createRoot}=require("react-dom/client"),act=React.act,h=React.createElement,root=createRoot(document.getElementById("root"));
const file=path.join(process.cwd(),"components/campaign-subscription.tsx"),m=new Module(file,module);m.filename=file;m.paths=module.paths;
m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,file);
const Panel=m.exports.CampaignSubscription,campaign={id:"A",name:"Fictional",access:{tenantId:"fictionala",role:"administrator"}};
const calls=[];let denied=0;
global.fetch=(url,init)=>new Promise(resolve=>{assert.equal(url,"/api/campaign-platform/subscription");calls.push({body:JSON.parse(init.body),resolve});});
const button=text=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent===text);
async function click(el){assert.ok(el);assert.equal(el.disabled,false);await act(async()=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})));}
async function reply(i,status,json){await act(async()=>calls[i].resolve({status,ok:status>=200&&status<300,json:async()=>json}));}
async function render(c){await act(async()=>root.render(h(Panel,{campaign:c,onDenied:()=>denied++})));}
(async()=>{
 await render(campaign);
 assert.equal(document.querySelectorAll("input").length,0);
 assert.equal(button("Review / create secure TEST checkout").disabled,true);
 assert.match(document.body.textContent,/\$4,999 for each new campaign/);assert.match(document.body.textContent,/never automatically renews/);
 await click(button("Load saved TEST subscription history"));
 assert.deepEqual(calls[0].body,{op:"history",ref:{tenantId:"fictionala",id:"A"}});
 await reply(0,503,{error:"Subscription TEST checkout is disabled."});
 assert.equal(button("Review / create secure TEST checkout").disabled,true);
 await click(button("Load saved TEST subscription history"));await reply(1,200,{enrollments:[]});
 await click(button("Prepare subscription review reference"));
 assert.equal(calls.length,2,"Reference preparation must not dispatch");
 assert.match(document.body.textContent,/Proposed subscription reference: [a-f0-9]{64}/);
 await click(button("Review / create secure TEST checkout"));
 assert.match(calls[2].body.id,/^[a-f0-9]{64}$/);
 assert.deepEqual(Object.keys(calls[2].body).sort(),["confirmed","id","op","ref","selection"]);
 assert.deepEqual(calls[2].body.selection,{plan:"standard",cadence:"monthly"});
 const row={id:calls[2].body.id,mode:"test",plan:"standard",cadence:"monthly",amountCents:129900,creation:"open",
  url:"https://checkout.stripe.com/c/fictional",cancellation:"none",projection:{state:"paid-active",service:true,download:true,serviceEnd:1800000000000,downloadUntil:1802592000000}};
 await reply(2,200,row);
 const anchor=document.querySelector("a");assert.equal(anchor.href,row.url);assert.equal(anchor.rel,"noopener noreferrer");assert.equal(anchor.getAttribute("referrerpolicy"),"no-referrer");
 await click(button("Verify with provider / reconcile"));assert.deepEqual(calls[3].body,{op:"reconcile",ref:{tenantId:"fictionala",id:"A"},id:row.id});
 await reply(3,200,row);
 await click(button("Cancel at paid-period end"));assert.equal(calls[4].body.id,row.id);assert.equal(calls[4].body.op,"cancel");
 await reply(4,503,{error:"Cancellation is unconfirmed. Reconcile the saved enrollment."});assert.match(document.body.textContent,/Cancellation is unconfirmed/);
 await click(button("Load saved TEST subscription history"));const delayed=calls.length-1;
 await render({...campaign,id:"B"});assert.equal(document.querySelector("a"),null);
 await reply(delayed,200,{enrollments:[row]});assert.equal(document.querySelector("a"),null);
 assert.equal(button("Review / create secure TEST checkout").disabled,true);
 await click(button("Load saved TEST subscription history"));await reply(calls.length-1,403,{error:"Access removed"});assert.equal(denied,1);
 await render({...campaign,access:{...campaign.access,role:"viewer"}});assert.equal(document.querySelector("button"),null);
 const setupFile=path.join(process.cwd(),"components/campaign-test-checkout.tsx"),sm=new Module(setupFile,module);
 sm.filename=setupFile;sm.paths=module.paths;
 sm._compile(ts.transpileModule(fs.readFileSync(setupFile,"utf8"),{fileName:setupFile,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,
  module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,setupFile);
 await act(async()=>root.render(h(sm.exports.CampaignTestCheckout,{campaign,onDenied:()=>denied++})));
 assert.equal(document.querySelector("input[type=checkbox]"),null);
 assert.equal(button("Review / open secure TEST checkout").disabled,true);
 const before=calls.length;
 await click(button("Prepare setup review reference"));
 assert.equal(calls.length,before,"Setup reference preparation must not dispatch");
 assert.match(document.body.textContent,/Test request reference: [a-f0-9]{64}/);
 global.fetch=(url,init)=>new Promise(resolve=>{assert.equal(url,"/api/campaign-platform/checkout");calls.push({body:JSON.parse(init.body),resolve});});
 await click(button("Review / open secure TEST checkout"));
 assert.equal(calls[before].body.remoteTraining,false);
 assert.match(calls[before].body.id,/^[a-f0-9]{64}$/);
 await reply(before,503,{error:"Test checkout unavailable; preserve earlier request."});
 await act(async()=>root.unmount());
 console.log("PASS rendered setup/subscription pre-dispatch reference preparation with zero requests, setup no-training, and real subscription controls: default OFF, separate setup/terms, bounded history/create/reconcile/cancel, no card data, hosted-link privacy, uncertainty, same-mounted A/B deferred response, denial and viewer.");
})().catch(e=>{console.error(e);process.exitCode=1;});
