// Actual Radix controls; fictional deferred fetch responses. No provider or email dispatch.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module");
const ts=require("typescript"),React=require("react"),{JSDOM}=require("jsdom");
const originalLoad=Module._load;
Module._load=function(n,p,main){if(n.startsWith("@/"))n=path.join(process.cwd(),n.slice(2));return originalLoad.call(this,n,p,main)};
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText,f);
const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview",pretendToBeVisual:true});
for(const k of ["window","document","navigator","HTMLElement","HTMLInputElement","HTMLSelectElement","Node","NodeFilter","DocumentFragment","Event","CustomEvent","MouseEvent","KeyboardEvent","FormData","MutationObserver"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.getComputedStyle=dom.window.getComputedStyle.bind(dom.window);globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {createRoot}=require("react-dom/client"),act=React.act,h=React.createElement,root=createRoot(document.getElementById("root"));
const file=path.join(process.cwd(),"components/campaign-services.tsx"),m=new Module(file,module);m.filename=file;m.paths=module.paths;
m.require=function(n){
 if(n==="@/components/campaign-test-checkout"){
  const f=path.join(process.cwd(),"components/campaign-test-checkout.tsx"),child=new Module(f,module);child.filename=f;child.paths=module.paths;
  child._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,f);
  return child.exports;
 }
 return n==="lucide-react"?{X:p=>h("svg",p)}:Module.prototype.require.call(this,n);
};
m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,file);
const Panel=m.exports.CampaignServicesPanel;
const campaign={id:"A",name:"Fictional Campaign",goal:2500000,gifts:[],constituents:[],access:{tenantId:"fictionalowner",role:"administrator",owner:true}};
const saved={id:"f".repeat(20),intake:{kind:"survey",campaignName:campaign.name,goal:campaign.goal,details:{purpose:"Fictional planning",audience:"Fictional board",targetResponses:25,contactName:"Fictional Contact",contactEmail:"contact@example.invalid",notes:"Quote only"},questions:[{id:"q1",text:"Fictional saved question?",options:["Yes","No"],multi:false}]},
 scopeDigest:"a".repeat(64),status:"prepared",sourceCurrent:true,binding:null,quote:null,approval:null,result:null,createdBy:"owner@example.invalid",createdAt:100000};
const mail={status:"prepared",preparedBy:saved.createdBy,preparedAt:100000,acceptedAt:null,draft:{to:"info@catapultfr.com",from:"website@catapultfr.com",replyTo:"contact@example.invalid",subject:"Fictional survey quote",text:"Exact fictional saved question?\n\nPowered by Catapult Launch · https://catapultfr.com"}};
const calls=[];let denied=0,confirmed=false;
global.fetch=(url,init)=>new Promise(resolve=>{assert.equal(url,"/api/campaign-platform/services");calls.push({body:JSON.parse(init.body),resolve})});
window.confirm=message=>{assert.match(message,/info@catapultfr.com/);assert.match(message,/does not send email/);return confirmed;};
const button=text=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent===text);
async function click(el){assert.ok(el);await act(async()=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})))}
async function reply(i,status,json){await act(async()=>calls[i].resolve({status,ok:status>=200&&status<300,json:async()=>json}))}
async function render(c,key){await act(async()=>root.render(h(Panel,{campaign:c,key,onDenied:()=>denied++})))}
(async()=>{
 await render(campaign,"admin");await click(button("Request survey quote"));assert.equal(calls.length,0);
 await click(button("Load / reload saved service history"));await reply(0,200,{requests:[saved]});
 await click(button("Prepare email handoff · NOT SENT"));assert.equal(calls.length,1,"cancelled confirmation saves nothing");
 confirmed=true;await click(button("Prepare email handoff · NOT SENT"));
 assert.deepEqual(calls[1].body,{op:"prepareSurveyEmail",id:saved.id,scopeDigest:saved.scopeDigest,confirmed:true,ref:{tenantId:"fictionalowner",id:"A"}});
 await reply(1,200,{id:saved.id,status:"prepared"});await reply(2,200,{requests:[{...saved,surveyEmail:mail}]});
 assert.match(document.body.textContent,/Email handoff ready for review · NOT SENT/);
 await click(document.querySelector("summary:last-of-type") || document.querySelector("summary"));
 assert.match(document.body.textContent,/info@catapultfr.com/);assert.match(document.body.textContent,/Exact fictional saved question/);
 assert.equal(button("Prepare email handoff · NOT SENT"),undefined,"no second preparation button after durable save");
 assert.equal(document.querySelectorAll('button').length>0,true);assert.ok(calls.every(c=>!String(c.body.op).match(/dispatch|send/i)));
 await render({...campaign,access:{...campaign.access,role:"staff"}},"staff");
 await click(button("Request survey quote"));await click(button("Load / reload saved service history"));await reply(3,200,{requests:[saved]});
 assert.equal(button("Prepare email handoff · NOT SENT"),undefined,"staff may prepare intake, not email handoff");
 await render(campaign,"admin-stale");await click(button("Request survey quote"));await click(button("Load / reload saved service history"));
 await render({...campaign,id:"B"},"other-campaign");
 await reply(4,200,{requests:[{...saved,surveyEmail:mail}]});
 assert.doesNotMatch(document.body.textContent,/Exact fictional saved question/,"delayed old campaign cannot appear after switch");
 await click(button("Request survey quote"));await click(button("Load / reload saved service history"));await reply(5,403,{error:"Revoked"});
 assert.equal(denied,1);assert.doesNotMatch(document.body.textContent,/Exact fictional saved question/);
 await act(async()=>root.unmount());
 console.log("PASS survey UI: real Radix review/confirmation, exact command, saved NOT SENT preview, staff boundary, deferred scope switch and revoked denial; zero dispatch.");
})().catch(e=>{console.error(e);process.exitCode=1});
