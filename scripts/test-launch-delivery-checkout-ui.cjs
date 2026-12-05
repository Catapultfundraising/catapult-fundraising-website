// Rendered real controls; deferred fictional HTTP only, no account/provider operations.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module");
const ts=require("typescript"),React=require("react"),{JSDOM}=require("jsdom");
const originalLoad=Module._load;
Module._load=function(n,p,main){if(n.startsWith("@/"))n=path.join(process.cwd(),n.slice(2));return originalLoad.call(this,n,p,main)};
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText,f);
const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview",pretendToBeVisual:true});
for(const k of ["window","document","navigator","HTMLElement","HTMLInputElement","Node","Event","MouseEvent"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.crypto=require("node:crypto").webcrypto;
const {createRoot}=require("react-dom/client"),act=React.act,h=React.createElement,root=createRoot(document.getElementById("root"));
const file=path.join(process.cwd(),"components/campaign-test-checkout.tsx"),m=new Module(file,module);m.filename=file;m.paths=module.paths;
m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,file);
const Panel=m.exports.CampaignTestCheckout,campaign={id:"A",name:"Fictional",access:{tenantId:"fictionala",role:"administrator"}};
const calls=[];let denied=0;window.confirm=()=>true;
global.fetch=(url,init)=>new Promise(resolve=>{assert.equal(url,"/api/campaign-platform/checkout");calls.push({body:JSON.parse(init.body),resolve})});
const button=text=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent===text);
async function click(el){assert.ok(el);await act(async()=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})))}
async function reply(i,status,json){await act(async()=>calls[i].resolve({status,ok:status>=200&&status<300,json:async()=>json}))}
async function render(c,key){await act(async()=>root.render(h(Panel,{campaign:c,key,onDenied:()=>denied++})))}
(async()=>{
 await render(campaign,"one");
 assert.equal(document.querySelectorAll("input").length,1);assert.equal(document.querySelector('input[type="text"]'),null);
 await click(button("Review / open secure TEST checkout"));assert.match(calls[0].body.id,/^[a-f0-9]{64}$/);
 assert.deepEqual(Object.keys(calls[0].body).sort(),["confirmed","id","op","ref","remoteTraining"]);
 await reply(0,503,{error:"Isolated test checkout disabled. No payment or paid access."});assert.match(document.body.textContent,/Isolated test checkout disabled/);
 await click(button("Load latest saved test receipt"));assert.deepEqual(calls[1].body,{op:"history",ref:{tenantId:"fictionala",id:"A"}});
 const row={id:"a".repeat(64),state:"open",remoteTraining:false,url:"https://checkout.stripe.com/c/pay/cs_test_fictional",entitlement:null};
 await reply(1,200,{checkouts:[row]});const anchor=document.querySelector("a");assert.equal(anchor.href,row.url);assert.equal(anchor.getAttribute("referrerpolicy"),"no-referrer");assert.equal(anchor.rel,"noopener noreferrer");
 assert.match(document.body.textContent,/return URLs do not prove payment/);
 await click(button("Verify test payment with server"));assert.equal(calls[2].body.op,"confirm");assert.equal(calls[2].body.id,row.id);
 await reply(2,200,{...row,state:"confirmed",entitlement:{mode:"test",guidedSetup:true,remoteTraining:false}});
 assert.match(document.body.textContent,/TEST entitlement recorded only/);assert.equal(document.querySelector("a"),null);
 await render(campaign,"stale");await click(button("Load latest saved test receipt"));
 await render({...campaign,id:"B"},"B");await reply(3,200,{checkouts:[row]});assert.equal(document.querySelector("a"),null);
 await click(button("Load latest saved test receipt"));await reply(4,403,{error:"Revoked"});assert.equal(denied,1);
 await render({...campaign,access:{...campaign.access,role:"viewer"}},"viewer");assert.equal(document.querySelector("button"),null);
 await act(async()=>root.unmount());
 console.log("PASS actual test-checkout UI: default-off truth, no card inputs, exact bounded create/history/confirm, no-referrer hosted link, TEST-only receipt, deferred scope/denial/viewer.");
})().catch(e=>{console.error(e);process.exitCode=1});
