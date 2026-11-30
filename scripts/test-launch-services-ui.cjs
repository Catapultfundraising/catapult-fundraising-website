// Actual scoped service panel, deferred fictional responses. No real network or service dispatch.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module");
const ts=require("typescript"),React=require("react"),{JSDOM}=require("jsdom");
const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview"});
for(const k of ["window","document","navigator","HTMLElement","Event","MouseEvent","FormData"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {createRoot}=require("react-dom/client"),act=React.act,h=React.createElement,root=createRoot(document.getElementById("root"));
const file=path.join(process.cwd(),"components/campaign-services.tsx"),m=new Module(file,module);m.filename=file;m.paths=module.paths;
m._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,file);
const Panel=m.exports.CampaignServicesPanel;
const campaign={id:"A",access:{tenantId:"fictional-owner",role:"staff",owner:false},constituents:[{cptid:100001,name:"Fictional Anne",recordKey:"a",state:"NV",profile:{city:"Fictional City"}}]};
const calls=[];let denied=0;
global.fetch=(url,init)=>new Promise(resolve=>calls.push({url,body:JSON.parse(init.body),resolve}));
const props=c=>({campaign:c,onDenied:()=>denied++});
const button=text=>Array.from(document.querySelectorAll("button")).find(b=>b.textContent===text);
async function click(el){assert.ok(el);await act(async()=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})))}
async function reply(index,status,json){await act(async()=>calls[index].resolve({status,ok:status>=200&&status<300,json:async()=>json}))}
const saved={id:"fictional-id",intake:{kind:"pir",person:{name:"Fictional Anne"},details:{...campaign.constituents[0].profile,state:"NV",relationship:"Fictional relationship",address:"",employer:"",notes:""}},
 status:"prepared",sourceCurrent:true,binding:null,quote:null,approval:null,result:null,createdBy:"staff@example.invalid",createdAt:100000};
(async()=>{
 await act(async()=>root.render(h(Panel,{...props(campaign),key:"A"})));
 assert.equal(calls.length,0,"opening panel sends nothing");assert.match(document.body.textContent,/not activated/);
 const target={tenantId:"fictional-owner",campaignId:"A",cptid:100001,recordKey:"a",nonce:1};
 await act(async()=>root.render(h(Panel,{...props(campaign),pirTarget:{...target,recordKey:"wrong"},key:"A"})));
 assert.equal(document.querySelector("details").open,false,"mismatched stable identity cannot open an intake");
 assert.equal(document.querySelector("select").value,"");
 await act(async()=>root.render(h(Panel,{...props(campaign),pirTarget:target,key:"A"})));
 assert.equal(document.querySelector("details").open,true);assert.equal(document.querySelector("select").value,"100001");
 assert.equal(document.activeElement,document.querySelector("select"),"record handoff focuses preselected prospect");
 assert.equal(document.querySelector("input[name=city]").value,"Fictional City");assert.equal(calls.length,0,"record handoff never saves or dispatches");
 await act(async()=>root.render(h(Panel,{...props({...campaign,constituents:[{...campaign.constituents[0],recordKey:"new-identity"}]}),pirTarget:target,key:"A"})));
 assert.equal(button("Save PIR intake · not an order").disabled,true,"same CPTID cannot rebound to a different stable person");
 await act(async()=>document.querySelector("form").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 assert.equal(calls.length,0,"stale person submit is refused");
 await act(async()=>root.render(h(Panel,{...props({...campaign,id:"B"}),pirTarget:target,key:"B-target"})));
 assert.equal(document.querySelector("details").open,false);assert.equal(document.querySelector("select").value,"","old campaign target cannot preselect same-ID B person");
 await act(async()=>root.render(h(Panel,{...props({...campaign,access:{...campaign.access,role:"viewer"}}),pirTarget:target,key:"viewer-target"})));
 assert.equal(document.querySelectorAll("form").length,0);assert.equal(document.querySelector("details").open,false,"viewer cannot open preparation via target");
 await act(async()=>root.render(h(Panel,{...props(campaign),key:"A-final"})));
 await click(button("Load / reload saved service history"));assert.equal(calls.length,1);
 await reply(0,200,{requests:[]});
 const select=document.querySelector("select");await act(async()=>{select.value="100001";select.dispatchEvent(new Event("change",{bubbles:true}))});
 const relationship=document.querySelector("textarea[name='relationship']");relationship.value="Fictional relationship";
 await act(async()=>document.querySelectorAll("form")[0].dispatchEvent(new Event("submit",{bubbles:true,cancelable:true})));
 assert.deepEqual(calls[1].body,{op:"preparePir",cptid:100001,details:{city:"Fictional City",state:"NV",relationship:"Fictional relationship",address:"",employer:"",notes:""},ref:{tenantId:"fictional-owner",id:"A"}});
 await reply(1,200,{id:"fictional-id"});assert.equal(calls[2].body.op,"list");
 // New campaign mounts before the old A list continuation; never display old private intake.
 await act(async()=>root.render(h(Panel,{...props({...campaign,id:"B"}),key:"B"})));
 await reply(2,200,{requests:[{...saved,intake:{...saved.intake,person:{name:"PRIVATE OLD A"}}}]});
 assert.doesNotMatch(document.body.textContent,/PRIVATE OLD A/);assert.equal(document.querySelectorAll("summary").length,1);
 await click(button("Load / reload saved service history"));await reply(3,200,{requests:[{...saved,status:"quoted",quote:{amountCents:20000,credits:1,expiresAt:Date.now()+60000}}]});
 assert.match(document.body.textContent,/PIR: Fictional Anne · quoted/);assert.match(document.body.textContent,/No verified service organization/);
 assert.equal(document.querySelectorAll("form").length,2);assert.equal(button("Approve exact scope and quote · no dispatch"),undefined,"staff cannot approve");
 await click(button("Cancel saved intake"));
 await act(async()=>root.render(h(Panel,{...props({...campaign,id:"B",access:{...campaign.access,role:"viewer"}}),key:"B-viewer"})));
 await reply(4,403,{error:"Old staff denied"});assert.equal(denied,0,"old scope denial ignored");
 assert.equal(document.querySelectorAll("form").length,0,"viewer has no mutations");
 await click(button("Load / reload saved service history"));await reply(5,403,{error:"Current viewer removed"});assert.equal(denied,1);
 await act(async()=>root.unmount());
 console.log("PASS actual services controls: scoped stable-person record handoff and focus; no target/mount side effects; mismatched identity/campaign/viewer refusal; exact saved-person intake; second-fetch/campaign-switch isolation; truthful not-sent/mapping status; staff no commercial approval; scope/role downgrade and denial clearing.");
})().catch(e=>{console.error(e);process.exitCode=1});
