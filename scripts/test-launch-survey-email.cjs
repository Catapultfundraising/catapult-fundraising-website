// Real facade -> EngageStore JSON -> actual backend receiver + CAS, fictional mail wire only.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript"),Module=require("node:module");
const web=process.cwd(),backend=process.env.CP_BACKEND_FIXTURE_ROOT;
if(!backend)throw Error("Set CP_BACKEND_FIXTURE_ROOT to exact reviewed backend fixture");
let session=null,store;const load=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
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
process.env.PORTAL_WRITE_SECRET="fictional-survey-transport-secret";
process.env.ENGAGE_CAMPAIGN_URL="https://backend.example.invalid/api/campaign-platform";
const backendPost=require(path.join(backend,"app/api/campaign-platform/route.ts")).POST;
const cp=require(path.join(backend,"lib/campaignPlatform.ts"));
const {CampaignAccess}=require(path.join(backend,"lib/campaign-platform/access-model.ts"));
const {CampaignServices,servicesId}=require(path.join(backend,"lib/campaign-platform/services-model.ts"));
const {EngageStore}=require(path.join(web,"lib/campaign-platform/engage-store.ts"));
const {MemoryStore}=require(path.join(web,"lib/campaign-platform/store.ts"));
const {SurveyEmailCoordinator,ResendSurveyEmailTransport}=require(path.join(web,"lib/campaign-platform/survey-email-coordinator.server.ts"));
const {surveyEmailDraft,surveyEmailIdentity}=require(path.join(web,"lib/campaign-platform/survey-email.ts"));
const facade=require(path.join(web,"app/api/campaign-platform/services/route.ts"));
let storeCalls=0;
global.fetch=async(url,init)=>{assert.equal(url,process.env.ENGAGE_CAMPAIGN_URL,"only in-process backend storage permitted");storeCalls++;return backendPost(new Request(url,init))};
const owner={email:"survey-admin@example.invalid",tenantId:"surveya"},staff={email:"surveyb@example.invalid",tenantId:"surveyb"},viewer={email:"surveyc@example.invalid",tenantId:"surveyc"},other={email:"surveyd@example.invalid",tenantId:"surveyd"};
const ref={tenantId:owner.tenantId,id:"surveyfixture"};
const body={id:ref.id,name:"Fictional Survey <Center>",goal:2500000,createdAt:"",prospects:[],gifts:[],constituents:[],
 info:{internalMarker:"DO NOT SEND 48271",docs:[{text:"PRIVATE ATTACHMENT 48271"}],survey:{questions:[{id:"q1",text:"Can <we> help?",options:["Yes","No"],multi:false},{id:"q2",text:"What matters?",options:[],multi:false}],responses:[{name:"PRIVATE RESPONDENT 48271"}]}}};
const details={purpose:"Planning & learning",audience:"Selected community supporters",targetResponses:25,contactName:"Fictional Contact",contactEmail:"contact@example.invalid",notes:"Before any calling, please quote."};
const denied=p=>assert.rejects(p,e=>e.code==="denied"),conflict=p=>assert.rejects(p,e=>e.code==="conflict");
async function response(c,status=200){const r=await facade.POST(new Request("https://website.example.invalid/api/campaign-platform/services",{method:"POST",headers:{"content-type":"application/json",origin:"https://website.example.invalid"},body:JSON.stringify(c)}));const b=await r.json();assert.equal(r.status,status,JSON.stringify(b));assert.equal(r.headers.get("cache-control"),"no-store");return b;}
async function invite(target,role){const i=await store.access(owner,{op:"invite",ref,email:target.email,role});await store.access(target,{op:"redeem",token:i.token});}
let checks=0;const pass=s=>{checks++;console.log(`PASS ${checks}: ${s}`)};
(async()=>{
 store=new EngageStore();
 for(const s of [owner,staff,viewer,other])await store.createAccount(s.email,"fictional-password-only",s.tenantId);
 await store.saveCampaign(owner,body);await invite(staff,"staff");await invite(viewer,"viewer");
 session=staff;const q=await response({op:"prepareSurvey",ref,details});
 const command={op:"prepareSurveyEmail",ref,id:q.id,scopeDigest:(await store.services(owner,{op:"list",ref})).requests[0].scopeDigest,confirmed:true};
 await response(command,403);session=viewer;await response(command,403);session=other;await response(command,403);session=null;await response(command,401);
 session=owner;await response({...command,to:"attacker@example.invalid"},400);await response({...command,confirmed:false},409);
 await response({...command,scopeDigest:"0".repeat(64)},409);
 pass("real facade/Engage JSON/backend strict command and admin-only ownership");
 await response(command);const replay=await response(command);assert.equal(replay.existing,true);
 let listed=(await response({op:"list",ref})).requests;assert.equal(listed.length,1);const mail=listed[0].surveyEmail;
 assert.equal(mail.status,"prepared");assert.equal(mail.draft.to,"info@catapultfr.com");
 assert.equal(mail.preparedBy,"survey-admin@example.invalid","hyphenated actual administrator survives prepare/list/reload");
 assert.match(mail.draft.text,/\$2,500,000/);assert.match(mail.draft.html,/&lt;we&gt;/);
 assert.doesNotMatch(JSON.stringify(mail),/48271|providerId|payloadDigest|"key"/);
 assert.equal(listed[0].status,"prepared");assert.equal(listed[0].quote,null);
 pass("durable dedupe, fixed recipient, escaped allowlisted snapshot, truthful prepared status");
 const service=new CampaignServices(new CampaignAccess(cp.accessPort),cp.accessPort);
 let sent=0;
 const off=new SurveyEmailCoordinator(service);await assert.rejects(off.dispatch(owner,ref,q.id),e=>e.code==="unavailable");
 for(const op of ["dispatchSurveyEmail","claimSurveyEmail","finishSurveyEmail","surveyEmailContext"])await response({op,ref,id:q.id},400);
 assert.equal(sent,0);pass("no route installs dispatch; default coordinator off; zero external calls");
 const originalRaw=await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)});
 const corrupt=JSON.parse(originalRaw);corrupt.requests[0].surveyEmail.payloadDigest="f".repeat(64);
 const badPort={...cp.accessPort,read:async r=>r.id===servicesId(ref.id)?JSON.stringify(corrupt):cp.accessPort.read(r)};
 await assert.rejects(new CampaignServices(new CampaignAccess(badPort),badPort).list(owner,ref),e=>e.code==="unavailable");
 corrupt.requests[0].surveyEmail.payloadDigest=JSON.parse(originalRaw).requests[0].surveyEmail.payloadDigest;
 corrupt.requests[0].surveyEmail.preparedBy="survey"+String.fromCharCode(1)+"admin@example.invalid";
 await assert.rejects(new CampaignServices(new CampaignAccess(badPort),badPort).list(owner,ref),e=>e.code==="unavailable");
 assert.equal(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),originalRaw);
 pass("corrupt immutable payload fails closed without resetting history");
 const originalBody=await store.getCampaign(owner,ref.id);
 await store.saveCampaign(owner,{...originalBody,goal:3000000});await response(command,409);
 await store.saveCampaign(owner,originalBody);
 pass("changed source cannot prepare/reuse stale handoff");
 // Durable claim before wire: losing concurrent attempts never call the provider.
 const transport={sendOnce:async(key,draft)=>{sent++;assert.equal(draft.to,"info@catapultfr.com");return {providerId:"fictionalReceipt1"}}};
 const ready=new SurveyEmailCoordinator(service,{enabled:true,transport,currentSession:async()=>owner});
 const outcomes=await Promise.allSettled([ready.dispatch(owner,ref,q.id),ready.dispatch(owner,ref,q.id)]);
 assert.equal(outcomes.filter(x=>x.status==="fulfilled").length,1);assert.equal(sent,1);
 listed=(await response({op:"list",ref})).requests;assert.equal(listed[0].surveyEmail.status,"accepted");assert.equal(listed[0].status,"prepared");assert.equal(listed[0].result,null);
 await conflict(ready.dispatch(owner,ref,q.id));assert.equal(sent,1);
 await response({op:"cancel",ref,id:q.id},409);
 pass("claim CAS serializes double-send, acceptance distinct from delivery/service, replay/cancel locked");
 async function newMail(note){
  const made=await response({op:"prepareSurvey",ref,details:{...details,notes:note}});
  const row=(await response({op:"list",ref})).requests.find(x=>x.id===made.id);
  await response({...command,id:made.id,scopeDigest:row.scopeDigest});return made.id;
 }
 const uncertain=await newMail("Fictional uncertain send");
 const uncertainCoordinator=new SurveyEmailCoordinator(service,{enabled:true,currentSession:async()=>owner,transport:{sendOnce:async()=>{sent++;throw Error("PRIVATE PROVIDER ERROR");}}});
 await assert.rejects(uncertainCoordinator.dispatch(owner,ref,uncertain),e=>e.code==="unavailable"&&!e.message.includes("PRIVATE"));
 assert.equal((await response({op:"list",ref})).requests.find(x=>x.id===uncertain).surveyEmail.status,"unconfirmed");
 await conflict(uncertainCoordinator.dispatch(owner,ref,uncertain));
 pass("ambiguous failure consumes claim permanently, no blind retry or raw error");
 const stale=await newMail("Fictional stale session");
 let sessions=0,staleWire=0;
 const staleCoordinator=new SurveyEmailCoordinator(service,{enabled:true,currentSession:async()=>++sessions===1?owner:null,transport:{sendOnce:async()=>{staleWire++;return {providerId:"never"}}}});
 await denied(staleCoordinator.dispatch(owner,ref,stale));assert.equal(staleWire,0);
 assert.equal((await response({op:"list",ref})).requests.find(x=>x.id===stale).surveyEmail.status,"sending");
 pass("post-claim session denial blocks wire and retains original reserved claim");
 const staffMail=await newMail("Fictional revocation");
 // Staff cannot claim; an invited administrator downgraded after claim cannot send.
 await denied(service.claimSurveyEmail(staff,ref,staffMail));
 await store.access(owner,{op:"member",ref,email:staff.email,role:"administrator"});
 let adminChecks=0,revokedWire=0;
 const revoked=new SurveyEmailCoordinator(service,{enabled:true,currentSession:async()=>{
  if(++adminChecks===2)await store.access(owner,{op:"member",ref,email:staff.email,role:"viewer"});
  return staff;
 },transport:{sendOnce:async()=>{revokedWire++;return {providerId:"never"}}}});
 await denied(revoked.dispatch(staff,ref,staffMail));assert.equal(revokedWire,0);
 assert.equal((await response({op:"list",ref})).requests.find(x=>x.id===staffMail).surveyEmail.status,"sending");
 pass("current role downgrade after claim blocks wire; durable original claim retained");
 // Exact established-provider HTTP contract, isolated injected wire only.
 let providerCalls=0;
 const adapter=new ResendSurveyEmailTransport("fictional-not-a-key",async(url,init)=>{
  providerCalls++;assert.equal(url,"https://api.resend.com/emails");const payload=JSON.parse(init.body);
  assert.deepEqual(payload.to,["info@catapultfr.com"]);assert.equal(payload.from,"Catapult Fundraising Website <website@catapultfr.com>");
  assert.equal(payload.reply_to,"contact@example.invalid");assert.match(init.headers["Idempotency-Key"],/^launch-survey-[a-f0-9]{64}$/);
  return {ok:true,json:async()=>({id:"fictionalReceipt2"})};
 });
 const draft=surveyEmailDraft(q.id,listed[0].intake),identity=surveyEmailIdentity(ref,q.id,listed[0].intake);
 await adapter.sendOnce(identity.key,draft);
 await assert.rejects(adapter.sendOnce(identity.key,{...draft,to:"wrong@example.invalid"}));
 await assert.rejects(adapter.sendOnce(identity.key,{...draft,replyTo:"contact@example.invalid\r\nBcc:evil@example.invalid"}));
 assert.equal(providerCalls,1);pass("fixed recipient/sender, header injection refusal and provider idempotency contract");
 const bytes=JSON.stringify(await store.getCampaign(owner,ref.id));assert.equal(bytes,JSON.stringify(originalBody),"source campaign untouched");
 // Memory adapter receives same command contract, preserving legacy sidecars.
 const memory=new MemoryStore();await memory.createAccount(owner.email,"fictional-password-only",owner.tenantId);await memory.saveCampaign(owner,body);
 const m=await memory.services(owner,{op:"prepareSurvey",ref,details});const ml=await memory.services(owner,{op:"list",ref});
 await memory.services(owner,{...command,id:m.id,scopeDigest:ml.requests[0].scopeDigest});
 assert.equal((await memory.services(owner,{op:"list",ref})).requests[0].surveyEmail.status,"prepared");
 pass("memory/store parity and unchanged original campaign bytes");
 assert.ok(storeCalls>0);console.log(`PASS ${checks} focused survey email checks; only in-process backend and injected fictional provider used.`);
})().catch(e=>{console.error(e);process.exitCode=1});
