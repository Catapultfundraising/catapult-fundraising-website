// Composed fictional website facade -> EngageStore body -> exact backend receiver/storage.
// Never contacts PI, Stripe, DonorSearch, email, SQL, or a real service account.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript"),Module=require("node:module"),crypto=require("node:crypto");
const backend=process.env.CP_BACKEND_FIXTURE_ROOT;if(!backend)throw Error("Set exact backend fixture root");
const web=process.cwd(),load=Module._load;let session=null,store;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,resolveJsonModule:true}}).outputText,f);
Module._load=function(n,p,main){
 if(n==="server-only")return {};
 const b=p?.filename.startsWith(backend);
 if(b&&n==="next/server")n=require.resolve(n,{paths:[web]});
 if(b&&n==="@/lib/db")return {getDb:()=>({kind:"memory"})};
 if(b&&n==="@/lib/db/mssql")return {q:()=>{throw Error("Unexpected SQL")},qOnce:()=>{throw Error("Unexpected SQL")}};
 if(n==="@/lib/campaign-platform/server")return {getStore:async()=>store,currentSession:async()=>session};
 if(n.startsWith("@/"))n=path.join(b?backend:web,n.slice(2));
 return load.call(this,n,p,main);
};
process.env.PORTAL_WRITE_SECRET="fictional-services-transport-secret";
process.env.ENGAGE_CAMPAIGN_URL="https://backend.example.invalid/api/campaign-platform";
const post=require(path.join(backend,"app/api/campaign-platform/route.ts")).POST;
const cp=require(path.join(backend,"lib/campaignPlatform.ts"));
const {CampaignAccess}=require(path.join(backend,"lib/campaign-platform/access-model.ts"));
const {CampaignServices,servicesId}=require(path.join(backend,"lib/campaign-platform/services-model.ts"));
const {serviceDigest}=require(path.join(web,"lib/campaign-platform/services-source.ts"));
const {EngageStore}=require(path.join(web,"lib/campaign-platform/engage-store.ts"));
const {MemoryStore}=require(path.join(web,"lib/campaign-platform/store.ts"));
const {LaunchServicesCoordinator}=require(path.join(web,"lib/campaign-platform/services-coordinator.server.ts"));
const facade=require(path.join(web,"app/api/campaign-platform/services/route.ts"));
store=new EngageStore();const wire=[];
global.fetch=async(url,init)=>{assert.equal(url,process.env.ENGAGE_CAMPAIGN_URL);wire.push(JSON.parse(init.body));return post(new Request(url,init))};
const req=b=>new Request("https://website.example.invalid/api/campaign-platform/services",{method:"POST",headers:{"content-type":"application/json",origin:"https://website.example.invalid"},body:JSON.stringify(b)});
const owner={email:"service-owner@example.invalid",tenantId:"service-owner"},staff={email:"service-staff@example.invalid",tenantId:"service-staff"},viewer={email:"service-viewer@example.invalid",tenantId:"service-viewer"},other={email:"service-other@example.invalid",tenantId:"service-other"};
const ref={tenantId:owner.tenantId,id:"fictional-services-campaign"};
const body={id:ref.id,name:"Fictional Services Fund",goal:2500000,createdAt:"",prospects:[],gifts:[
 {donor:"Fictional Anne",amount:1200,kind:"gift",origin:"manual",date:null},{donor:"Fictional Anne",amount:2300,kind:"pledge",date:null}],
 constituents:[{cptid:100001,recordKey:"person-a",name:"Fictional Anne",state:"NV",given:3500,profile:{city:"Fictional City",addr1:"123 Fictional-Only Way"}}],
 edits:{"person-a":{ask:10000}},notes:{"person-a":[{note:"Private original manual note"}]},
 info:{survey:{questions:[{id:"q1",text:"Fictional approved question?",options:["Yes","No"]},{id:"q2",text:"Fictional multiple?",options:["A","B"],multi:true}],responses:[]}}};
const details={city:"Fictional City",state:"NV",relationship:"Longtime fictional supporter",address:"123 Fictional-Only Way",employer:"Fictional Employer",notes:"Fictional intake only"};
const surveyDetails={purpose:"Fictional planning study",audience:"Board and selected supporters",targetResponses:25,contactName:"Fictional Contact",contactEmail:"contact@example.invalid",notes:"No real calling"};
async function response(command,status=200){const r=await facade.POST(req(command)),b=await r.json();assert.equal(r.status,status,JSON.stringify(b));assert.equal(r.headers.get("cache-control"),"no-store");return b}
async function invite(s,role){const i=await store.access(owner,{op:"invite",ref,email:s.email,role});await store.access(s,{op:"redeem",token:i.token});}
const denied=p=>assert.rejects(p,e=>e.code==="denied"),conflict=p=>assert.rejects(p,e=>e.code==="conflict");
const service=new CampaignServices(new CampaignAccess(cp.accessPort),cp.accessPort);
const list=async()=> (await service.list(owner,ref)).requests;
const binding={service:"prospect-intelligence",organizationId:"explicitly-verified-fictional-org",verifiedBy:"fictional-service-reviewer",verifiedAt:Date.now()-1000,proofRef:"fictional-confirmation-not-email"};
const quoteFor=q=>({id:"fictional-live-offer",catalogRevision:"fictional-service-catalog-current",amountCents:20000,credits:1,currency:"USD",scopeDigest:q.scopeDigest,expiresAt:Date.now()+600000});
const updateFor=(q,props={})=>({eventId:"fictional-quote-event",externalOrderId:null,scopeDigest:q.scopeDigest,organizationId:binding.organizationId,status:"quoted",quote:quoteFor(q),result:null,...props});
async function authorize(id){const q=(await list()).find(q=>q.id===id);return service.authorize(owner,ref,id,q.quoteDigest,q.scopeDigest,true);}
(async()=>{
 for(const s of [owner,staff,viewer,other])await store.createAccount(s.email,"fictional-password-only",s.tenantId);
 await store.saveCampaign(owner,body);await invite(staff,"staff");await invite(viewer,"viewer");
 session=staff;
 const made=await response({op:"preparePir",ref,cptid:100001,details});
 const again=await response({op:"preparePir",ref,cptid:100001,details});assert.equal(again.id,made.id);assert.equal(again.existing,true);
 const survey=await response({op:"prepareSurvey",ref,details:surveyDetails});
 assert.equal((await list()).length,2);
 for(const op of ["bind","applyUpdate","claim","dispatch","finish","delivered"])await response({op,ref,id:made.id},400);
 await response({op:"preparePir",ref,cptid:100001,details,quote:{amountCents:1}},400);
 await response({op:"preparePir",ref,cptid:100001,details:{...details,price:1}},400);
 session=viewer;await response({op:"list",ref});await response({op:"preparePir",ref,cptid:100001,details},403);
 session=other;await response({op:"list",ref},403);
 session=owner;
 await denied(service.authorize(staff,ref,made.id,"","",true));
 await conflict(service.authorize(owner,ref,made.id,"","",true));
 await assert.rejects(service.bind(owner,ref,made.id,{...binding,service:"catapult-surveys"}));
 await service.bind(owner,ref,made.id,binding);
 let q=(await list()).find(q=>q.id===made.id),event=updateFor(q);
 await service.applyUpdate(owner,ref,made.id,event);
 await service.applyUpdate(owner,ref,made.id,event); // exact event replay is idempotent
 await conflict(service.applyUpdate(owner,ref,made.id,{...event,quote:{...event.quote,amountCents:1}}));
 q=(await list()).find(q=>q.id===made.id);
 await denied(service.authorize(staff,ref,made.id,q.quoteDigest,q.scopeDigest,true));
 await conflict(service.authorize(owner,ref,made.id,q.quoteDigest,"0".repeat(64),true));
 await conflict(service.authorize(owner,ref,made.id,q.quoteDigest,q.scopeDigest,false));
 await authorize(made.id);assert.equal((await list())[0].status,"authorized");
 let external=0;
 const off=new LaunchServicesCoordinator(service);
 await assert.rejects(off.dispatch(owner,ref,made.id),e=>e.code==="unavailable");assert.equal(external,0);
 const runtime={enabled:true,allowDispatch:true,bridge:{
  quoteOrStatus:async()=>null,submitOnce:async()=>{external++;throw Error("Fictional ambiguous outcome")},
  findByRequestKey:async()=>{external++;return null},reviewedPdf:async()=>{external++;return new Uint8Array()}
 }};
 const coordinator=new LaunchServicesCoordinator(service,runtime);
 await assert.rejects(coordinator.dispatch(owner,ref,made.id),e=>e.code==="unavailable");
 assert.equal(external,1);assert.equal((await list())[0].status,"recovery-required");
 await conflict(coordinator.dispatch(owner,ref,made.id));assert.equal(external,1,"no duplicate submit after ambiguity");
 await coordinator.dispatch(owner,ref,made.id,true);assert.equal(external,2,"recovery only reads by original key");
 const pdf=Buffer.from("%PDF-1.7\nFictional reviewed-only fixture");
 const result={artifactRef:"fictional-private-artifact",reviewedAt:Date.now()-1,reviewerRef:"fictional-existing-pi-reviewer",externalStatus:"delivered",
  sha256:crypto.createHash("sha256").update(pdf).digest("hex"),bytes:pdf.length,summary:"Fictional staff-approved profile.",survey:null};
 q=(await list())[0];
 await service.applyUpdate(owner,ref,made.id,updateFor(q,{eventId:"fictional-processing",externalOrderId:"fictional-existing-order",status:"processing",quote:null}));
 await service.applyUpdate(owner,ref,made.id,updateFor(q,{eventId:"fictional-internal-review",externalOrderId:"fictional-existing-order",status:"in-review",quote:null}));
 await assert.rejects(service.applyUpdate(owner,ref,made.id,updateFor(q,{eventId:"bad-unreviewed",externalOrderId:"fictional-existing-order",status:"delivered",quote:null,result:{...result,externalStatus:"in_review"}})));
 await service.applyUpdate(owner,ref,made.id,updateFor(q,{eventId:"fictional-reviewed-delivery",externalOrderId:"fictional-existing-order",status:"delivered",quote:null,result}));
 const browser=JSON.stringify(await list());assert.doesNotMatch(browser,/fictional-private-artifact|fictional-existing-order|proofRef|eventIds|requestKey/);
 const downloadable=new LaunchServicesCoordinator(service,{enabled:true,bridge:{...runtime.bridge,reviewedPdf:async()=>pdf}});
 assert.deepEqual(await downloadable.download(viewer,ref,made.id),pdf);
 // Revoke during the actual external await: no result bytes are returned.
 let release,entered;const inside=new Promise(r=>entered=r);
 const stale=new LaunchServicesCoordinator(service,{enabled:true,bridge:{...runtime.bridge,reviewedPdf:()=>new Promise(r=>{release=r;entered()})}});
 const pending=stale.download(viewer,ref,made.id);await inside;
 await store.access(owner,{op:"member",ref,email:viewer.email,role:null});release(pdf);await denied(pending);
 // Current source change blocks result attachment/retrieval without overwriting original intake or money.
 const changed=await store.getCampaign(owner,ref.id);changed.constituents[0].name="Fictional Anne changed";await store.saveCampaign(owner,changed);
 await conflict(downloadable.download(owner,ref,made.id));assert.equal((await list())[0].sourceCurrent,false);
 assert.deepEqual((await store.getCampaign(owner,ref.id)).gifts,body.gifts);
 assert.deepEqual((await store.getCampaign(owner,ref.id)).edits,body.edits);
 assert.deepEqual((await store.getCampaign(owner,ref.id)).notes,body.notes);
 assert.equal((await store.listCampaigns(owner)).length,1);
 assert.doesNotMatch(JSON.stringify(await store.getCampaign(owner,ref.id)),/launch-services-v1|fictional-approved-profile|artifactRef/);
 await assert.rejects(store.getCampaign(owner,servicesId(ref.id)));
 await assert.rejects(store.saveCampaign(owner,{...body,id:servicesId(ref.id)}));
 // Survey scope is frozen, typed results cannot reinterpret questions/counts, and not donor-level call notes.
 await service.bind(owner,ref,survey.id,{...binding,service:"catapult-surveys"});
 q=(await list()).find(q=>q.id===survey.id);
 await service.applyUpdate(owner,ref,q.id,updateFor(q,{eventId:"survey-quote"}));await authorize(q.id);await service.claim(owner,ref,q.id);
 await assert.rejects(service.applyUpdate(owner,ref,q.id,updateFor(q,{eventId:"survey-wrong-counts",externalOrderId:"survey-order",status:"delivered",quote:null,
  result:{...result,survey:{completed:2,questions:[{id:"q1",counts:[{option:"Yes",count:3},{option:"No",count:0}]},{id:"q2",counts:[{option:"A",count:2},{option:"B",count:2}]}]}}})));
 await service.applyUpdate(owner,ref,q.id,updateFor(q,{eventId:"survey-reviewed",externalOrderId:"survey-order",status:"delivered",quote:null,
  result:{...result,survey:{completed:2,questions:[{id:"q1",counts:[{option:"Yes",count:1},{option:"No",count:1}]},{id:"q2",counts:[{option:"A",count:2},{option:"B",count:2}]}]}}}));
 // Ordinary UI saves cannot invent or revert sidecar status/quotes/results.
 const ordinary=await store.getCampaign(owner,ref.id);await store.saveCampaign(owner,{...ordinary,name:"Fictional renamed campaign"});
 assert.equal((await list()).find(q=>q.id===made.id).status,"delivered");
 // Access changed AFTER the staff snapshot but BEFORE registry commit: same ACL CAS refuses it.
 const originalCommit=cp.accessPort.commit;let raced=false;
 cp.accessPort.commit=async c=>{
  if(c.services&&c.actor.email===staff.email&&!raced){raced=true;await store.access(owner,{op:"member",ref,email:staff.email,role:"viewer"});}
  return originalCommit(c);
 };
 const countBefore=(await list()).length;
 await conflict(service.prepare(staff,ref,"pir",{...details,relationship:"Fictional racing intake"},100001));
 cp.accessPort.commit=originalCommit;assert.equal((await list()).length,countBefore);
 await store.access(owner,{op:"member",ref,email:staff.email,role:"staff"});
 // Source changed in the same window: do not persist stale scope.
 let sourceRaced=false;cp.accessPort.commit=async c=>{
  if(c.services&&!sourceRaced){sourceRaced=true;const latest=await store.getCampaign(owner,ref.id);latest.constituents[0].state="CA";await store.saveCampaign(owner,latest);}
  return originalCommit(c);
 };
 await conflict(service.prepare(staff,ref,"pir",{...details,relationship:"Fictional source race"},100001));
 cp.accessPort.commit=originalCommit;assert.equal((await list()).length,countBefore);
 const missingPort={...cp.accessPort,read:async r=>r.id===servicesId(ref.id)?null:cp.accessPort.read(r)};
 await assert.rejects(new CampaignServices(new CampaignAccess(missingPort),missingPort).list(owner,ref),e=>e.code==="unavailable");
 const raw=await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)});
 const corruptPort={...cp.accessPort,read:async r=>r.id===servicesId(ref.id)?"{}":cp.accessPort.read(r)};
 await assert.rejects(new CampaignServices(new CampaignAccess(corruptPort),corruptPort).list(owner,ref),e=>e.code==="unavailable");
 assert.equal(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),raw,"fail-closed reads never reset history");
 // Mirror actual prepared-intake semantics through the standalone in-memory adapter.
 const memory=new MemoryStore();await memory.createAccount(owner.email,"fictional-password-only",owner.tenantId);await memory.saveCampaign(owner,body);
 await memory.services(owner,{op:"preparePir",ref,cptid:100001,details});
 assert.equal((await memory.services(owner,{op:"list",ref})).requests.length,1);
 assert.ok(wire.some(w=>w.action==="campaignServices"&&w.actor.email===staff.email&&w.command.op==="preparePir"));
 assert.equal((await post(new Request(process.env.ENGAGE_CAMPAIGN_URL,{method:"POST",headers:{authorization:`Bearer ${process.env.PORTAL_WRITE_SECRET}`,"content-type":"application/json"},
  body:JSON.stringify({action:"campaignServiceBridge"})}))).status,503);
 console.log("PASS composed service intake/history, exact nested transport, scope snapshots, duplicate preparation/event replay, immutable actual event digest, staff/admin/viewer/cross-account gates, default-off commerce, ambiguity recovery-only, existing review gate, private result metadata, revoked/stale download refusal, survey counts, atomic source/revocation races, missing/corrupt anchor fail-closed, money/manual preservation and reserved sidecars. Fictional bridges only; no SQL engine/live service call.");
})().catch(e=>{console.error(e);process.exitCode=1});
