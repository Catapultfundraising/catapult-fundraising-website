// Actual Radix modal + scoped service panel; deferred fictional responses, no real service.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module");
const ts=require("typescript"),React=require("react"),{JSDOM}=require("jsdom");
const originalLoad=Module._load;
Module._load=function(n,p,main){if(n.startsWith("@/"))n=path.join(process.cwd(),n.slice(2));return originalLoad.call(this,n,p,main)};
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText,f);
const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview",pretendToBeVisual:true});
for(const k of ["window","document","navigator","HTMLElement","HTMLInputElement","HTMLSelectElement","Node","NodeFilter","DocumentFragment","Event","CustomEvent","MouseEvent","KeyboardEvent","FormData","MutationObserver"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.getComputedStyle=dom.window.getComputedStyle.bind(dom.window);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {createRoot}=require("react-dom/client"),act=React.act,h=React.createElement,root=createRoot(document.getElementById("root"));
const file=path.join(process.cwd(),"components/campaign-services.tsx"),m=new Module(file,module);m.filename=file;m.paths=module.paths;
// Only the decorative icon is stubbed: installed lucide has CJS .js under type:module.
// Radix portal, focus scope, dismissable layer and modal semantics are real.
m.require=function(name){
 if(name==="@/components/campaign-test-checkout"){
  const f=path.join(process.cwd(),"components/campaign-test-checkout.tsx"),child=new Module(f,module);child.filename=f;child.paths=module.paths;
  child._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,f);
  return child.exports;
 }
 return name==="lucide-react"?{X:props=>h("svg",props)}:Module.prototype.require.call(this,name);
};
m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,file);
const Panel=m.exports.CampaignServicesPanel;
const campaign={id:"A",name:"Fictional campaign",goal:5000000,info:{survey:{questions:[{id:"q1",text:"Fictional saved question?",options:["Yes","No"],multi:false}]}},gifts:[],access:{tenantId:"fictional-owner",role:"staff",owner:false},notes:{a:[{date:"2026-11-29",kind:"Call",by:"Fictional staff",note:"Identity supplied by client."}]},constituents:[
 {cptid:100001,name:"Fictional Anne",recordKey:"a",state:"NV",profile:{city:"Fictional City",addr1:"10 Fictional Way",addr2:"Unit 2",zip:"00000",bizName:"Fictional Employer",bizPos:"Director",interest:"Client-supplied arts interest",board:"No",email:"anne@example.invalid"}},
 {cptid:100002,name:"Fictional Bea",recordKey:"b",state:"CA",profile:{city:"Second City"}}
]};
const calls=[];let denied=0;
global.fetch=(url,init)=>new Promise(resolve=>calls.push({url,body:JSON.parse(init.body),resolve}));
const props=c=>({campaign:c,onDenied:()=>denied++});
const button=text=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent===text);
const dialog=()=>document.querySelector('[role="dialog"]');
async function click(el){assert.ok(el,"expected compact entry / drawer control");await act(async()=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})))}
async function reply(index,status,json){await act(async()=>calls[index].resolve({status,ok:status>=200&&status<300,json:async()=>json}))}
const saved={id:"fictional-id",intake:{kind:"pir",person:{name:"Fictional Anne"},details:{...campaign.constituents[0].profile,state:"NV",relationship:"Fictional relationship",address:"",employer:"",notes:""}},
 status:"prepared",sourceCurrent:true,binding:null,quote:null,approval:null,result:null,createdBy:"staff@example.invalid",createdAt:100000};
(async()=>{
 await act(async()=>root.render(h(Panel,{...props(campaign),key:"A"})));
 assert.equal(document.querySelectorAll("form").length,0,"no bulky top-of-data forms");assert.equal(dialog(),null);
 assert.ok(button("Request PIR"));assert.ok(button("Request survey quote"));assert.equal(calls.length,0);
 const target={tenantId:"fictional-owner",campaignId:"A",cptid:100001,recordKey:"a",nonce:1};
 await act(async()=>root.render(h(Panel,{...props(campaign),pirTarget:{...target,recordKey:"wrong"},key:"A"})));
 assert.equal(dialog(),null,"mismatched stable identity cannot open an intake");
 await act(async()=>root.render(h(Panel,{...props(campaign),pirTarget:target,key:"A"})));
 assert.equal(dialog().dataset.side,"left");assert.match(dialog().className,/left-0/);assert.equal(document.querySelector("select").value,"100001");
 assert.equal(document.activeElement===document.querySelector("select"),true,"record handoff focuses exact preselected prospect");
 assert.equal(document.querySelectorAll("form").length,1,"PIR only, not both inline forms");
 assert.equal(document.querySelector("input[name=city]").value,"Fictional City");assert.equal(calls.length,0,"record handoff never saves or dispatches");
 assert.match(dialog().textContent,/not activated/);
 assert.doesNotMatch(dialog().textContent,/survey|calling scope/i,"PIR language is independent of survey");
 assert.equal(document.querySelector("input[name=address]").value,"10 Fictional Way, Unit 2, 00000");
 assert.equal(document.querySelector("input[name=employer]").value,"Fictional Employer · Director");
 assert.match(document.querySelector("textarea[name=relationship]").value,/Board membership: No/,"retain explicit negative engagement, do not invent a role");
 assert.match(document.querySelector("textarea[name=notes]").value,/anne@example.invalid/);
 assert.match(document.querySelector("textarea[name=notes]").value,/Identity supplied by client/);
 document.querySelector("input[name=city]").value="Manually edited city";
 await act(async()=>root.render(h(Panel,{...props({...campaign,name:"rerender only"}),pirTarget:target,key:"A"})));
 assert.equal(document.querySelector("input[name=city]").value,"Manually edited city","rerender does not overwrite staff edits");
 const choose=async value=>act(async()=>{const s=document.querySelector("select");s.value=value;s.dispatchEvent(new Event("change",{bubbles:true}))});
 await choose("100002");assert.equal(document.querySelector("input[name=city]").value,"Second City");assert.equal(document.querySelector("textarea[name=relationship]").value,"","no invented relationship");
 await choose("100001");assert.equal(document.querySelector("input[name=city]").value,"Manually edited city","switching prospect retains that identity's unsaved draft");
 await act(async()=>root.render(h(Panel,{...props({...campaign,constituents:[{...campaign.constituents[0],recordKey:"new-identity"}]}),pirTarget:target,key:"A"})));
 assert.equal(button("Save PIR intake · not an order").disabled,true,"same CPTID cannot rebound to another person");
 await act(async()=>document.querySelector("form").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 assert.equal(calls.length,0,"stale person submit refused");
 await act(async()=>root.render(h(Panel,{...props({...campaign,id:"B"}),pirTarget:target,key:"B-target"})));
 assert.equal(dialog(),null,"campaign switch removes old modal/selection");
 await act(async()=>root.render(h(Panel,{...props({...campaign,access:{...campaign.access,role:"viewer"}}),pirTarget:target,key:"viewer-target"})));
 assert.equal(dialog(),null);assert.equal(document.querySelectorAll("form").length,0);assert.equal(button("Request PIR"),undefined);
 await click(button("PIR history"));assert.equal(document.querySelectorAll("form").length,0,"viewer history cannot prepare");
 const pirReturned=new Promise(resolve=>button("PIR history").addEventListener("focus",resolve,{once:true}));
 await click(document.querySelector('[aria-label="Close service drawer"]'));await pirReturned;
 await act(async()=>root.render(h(Panel,{...props(campaign),key:"A-final"})));
 await click(button("Request PIR"));assert.equal(calls.length,0);
 await click(button("Load / reload saved service history"));await reply(0,200,{requests:[]});
 const select=document.querySelector("select");await act(async()=>{select.value="100001";select.dispatchEvent(new Event("change",{bubbles:true}))});
 document.querySelector("textarea[name='relationship']").value="Fictional relationship";
 await act(async()=>document.querySelector("form").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 assert.deepEqual(calls[1].body,{op:"preparePir",cptid:100001,details:{...m.exports.prospectPirDefaults(campaign,campaign.constituents[0]),relationship:"Fictional relationship"},ref:{tenantId:"fictional-owner",id:"A"}});
 await reply(1,200,{id:"fictional-id"});assert.equal(calls[2].body.op,"list");
 await act(async()=>root.render(h(Panel,{...props({...campaign,id:"B"}),key:"B"})));
 await reply(2,200,{requests:[{...saved,intake:{...saved.intake,person:{name:"PRIVATE OLD A"}}}]});
 assert.equal(dialog(),null);assert.doesNotMatch(document.body.textContent,/PRIVATE OLD A/);
 await click(button("Request PIR"));await click(button("Load / reload saved service history"));
 await reply(3,200,{requests:[{...saved,status:"quoted",quote:{amountCents:20000,credits:1,expiresAt:Date.now()+60000}}]});
 assert.match(dialog().textContent,/PIR: Fictional Anne · quoted/);assert.match(dialog().textContent,/No verified service organization/);
 assert.equal(button("Approve exact scope and quote · no dispatch"),undefined,"staff cannot approve");
 const staffReturned=new Promise(resolve=>button("Request PIR").addEventListener("focus",resolve,{once:true}));
 await click(document.querySelector('[aria-label="Close service drawer"]'));await staffReturned;
 assert.equal(dialog(),null);assert.equal(document.activeElement===button("Request PIR"),true,"close restores compact control focus");
 await click(button("Request survey quote"));
 assert.equal(dialog().dataset.side,"left");assert.equal(document.querySelectorAll("form").length,1);
 assert.ok(document.querySelector('textarea[name="purpose"]'));assert.equal(document.querySelector("select"),null);
 assert.doesNotMatch(dialog().textContent,/PIR: Fictional Anne/,"PIR history excluded from survey drawer");
 assert.doesNotMatch(dialog().textContent,/Prospect Intelligence|PIR pricing|PIR ordering/,"survey language is independent of PIR");
 assert.match(dialog().textContent,/Catapult survey quote requests/);
 assert.match(dialog().textContent,/Saved only · NOT SENT/);
 assert.match(dialog().textContent,/Delivery of quote requests to Catapult is not activated/);
 assert.match(dialog().textContent,/not a calling-service integration/);
 assert.doesNotMatch(dialog().textContent,/survey \/ calling|schedule callers|calling dispatch/i);
 const details={purpose:"Understand the saved campaign priorities",audience:"Fictional supporters only",targetResponses:40,contactName:"Fictional contact",contactEmail:"quote@example.invalid",notes:"Request a timeline and deliverables; no work authorized."};
 for(const [name,value] of Object.entries({purpose:details.purpose,audience:details.audience,target:details.targetResponses,contactName:details.contactName,contactEmail:details.contactEmail,notes:details.notes}))document.querySelector(`[name="${name}"]`).value=String(value);
 await act(async()=>document.querySelector("form").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 assert.deepEqual(calls[4].body,{op:"prepareSurvey",details,ref:{tenantId:"fictional-owner",id:"B"}},"unchanged saved-intake protocol, no sending/price/result fields");
 await reply(4,200,{id:"fictional-survey"});
 assert.equal(calls[5].body.op,"list");
 const survey={...saved,id:"fictional-survey",intake:{kind:"survey",campaignName:campaign.name,goal:campaign.goal,details,questions:campaign.info.survey.questions}};
 await reply(5,200,{requests:[saved,survey]});
 assert.match(dialog().textContent,/Survey quote request · Saved intake · NOT SENT/);
 assert.match(dialog().textContent,/Fictional saved question\? \(Yes; No\)/,"saved exact question snapshot stays reviewable");
 assert.match(dialog().textContent,/No survey quote or service start is implied/);
 assert.match(dialog().textContent,/info@catapultfr.com/);
 assert.doesNotMatch(dialog().textContent,/PIR: Fictional Anne/);
 // Radix dispatches close autofocus after unmount; await the actual focus event, not a timer.
 const returned=new Promise(resolve=>button("Request survey quote").addEventListener("focus",resolve,{once:true}));
 await act(async()=>document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true})));
 await returned;
 assert.equal(dialog(),null,"Escape closes");assert.equal(document.activeElement===button("Request survey quote"),true,"Escape restores survey control focus");
 await click(button("Request PIR"));await click(button("Load / reload saved service history"));await reply(6,200,{requests:[saved]});
 await click(button("Cancel saved intake"));
 await act(async()=>root.render(h(Panel,{...props({...campaign,id:"B",access:{...campaign.access,role:"viewer"}}),key:"B-viewer"})));
 await reply(7,403,{error:"Old staff denied"});assert.equal(denied,0,"old scope denial ignored");
 assert.equal(dialog(),null);await click(button("PIR history"));assert.equal(document.querySelectorAll("form").length,0);
 await click(button("Load / reload saved service history"));await reply(8,403,{error:"Current viewer removed"});assert.equal(denied,1);
 await act(async()=>root.unmount());assert.equal(dialog(),null);
 console.log("PASS actual services LEFT modal: quote-only survey copy/unchanged wire/saved snapshot/NOT SENT, compact closed state, stable-person PIR handoff/focus/no calls, kind-filtered history, close/Escape/return focus, viewer read-only, second-fetch/account scope and downgrade/denial guards.");
})().catch(async e=>{console.error(e);await act(async()=>root.unmount());process.exitCode=1}).finally(()=>dom.window.close());
