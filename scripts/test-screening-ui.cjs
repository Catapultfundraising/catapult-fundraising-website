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
 await act(async()=>root.unmount());
 console.log("PASS actual screening panel: no opening side effects, truthful default-off503, preparation exact source scope, no paid controls while off, old scope denial ignored, current denial clears parent, viewer has no screening controls.");
})().catch(e=>{console.error(e);process.exitCode=1});
