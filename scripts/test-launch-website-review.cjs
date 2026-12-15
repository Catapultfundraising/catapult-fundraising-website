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
const facade=require(path.join(web,"app/api/campaign-platform/website-review/route.ts"));
let storeCalls=0;
global.fetch=async(url,init)=>{assert.equal(url,process.env.ENGAGE_CAMPAIGN_URL,"only in-process backend storage permitted");storeCalls++;return backendPost(new Request(url,init))};
const owner={email:"survey-admin@example.invalid",tenantId:"surveya"},staff={email:"surveyb@example.invalid",tenantId:"surveyb"},viewer={email:"surveyc@example.invalid",tenantId:"surveyc"},other={email:"surveyd@example.invalid",tenantId:"surveyd"};
const ref={tenantId:owner.tenantId,id:"surveyfixture"};
const body={id:ref.id,name:"Fictional Survey <Center>",goal:2500000,createdAt:"",prospects:[],gifts:[],constituents:[],
 info:{orgName:"Fictional Harbor",projectName:"Learning Center",mission:"Learning together",story:"A community education organization.",need:"Accessible classrooms",project:"Renovate classrooms",websiteSettings:{layout:"classic",showThermometer:true},internalMarker:"DO NOT SEND 48271",docs:[{text:"PRIVATE ATTACHMENT 48271"}],survey:{questions:[{id:"q1",text:"Can <we> help?",options:["Yes","No"],multi:false},{id:"q2",text:"What matters?",options:[],multi:false}],responses:[{name:"PRIVATE RESPONDENT 48271"}]}}};
const details={purpose:"Planning & learning",audience:"Selected community supporters",targetResponses:25,contactName:"Fictional Contact",contactEmail:"contact@example.invalid",notes:"Before any calling, please quote."};
const denied=p=>assert.rejects(p,e=>e.code==="denied"),conflict=p=>assert.rejects(p,e=>e.code==="conflict");
async function response(c,status=200){const r=await facade.POST(new Request("https://website.example.invalid/api/campaign-platform/services",{method:"POST",headers:{"content-type":"application/json",origin:"https://website.example.invalid"},body:JSON.stringify(c)}));const b=await r.json();assert.equal(r.status,status,JSON.stringify(b));assert.equal(r.headers.get("cache-control"),"no-store");return b;}
async function invite(target,role){const i=await store.access(owner,{op:"invite",ref,email:target.email,role});await store.access(target,{op:"redeem",token:i.token});}
const {websiteHash,websiteSourceDigest,validWebsiteReviews}=require(path.join(web,"lib/campaign-platform/website-review.ts"));
const {renderSavedWebsite}=require(path.join(web,"lib/campaign-platform/website-review.server.ts"));
const surveyFacade=require(path.join(web,"app/api/campaign-platform/services/route.ts"));
let checks=0;const pass=s=>console.log(`PASS ${++checks}: ${s}`);
(async()=>{
 store=new EngageStore();
 for(const s of [owner,staff,viewer,other])await store.createAccount(s.email,"fictional-password-only",s.tenantId);
 await store.saveCampaign(owner,body);await invite(staff,"staff");await invite(viewer,"viewer");
 const original=JSON.stringify(await store.getCampaign(owner,ref.id));
 session=owner;
 const q=await store.services(owner,{op:"prepareSurvey",ref,details});
 const requestsBefore=JSON.stringify((await store.services(owner,{op:"list",ref})).requests);
 for(const s of [staff,viewer,other,null]){session=s;await response({op:"preview",ref},s?403:401);}
 session=owner;
 await response({op:"preview",ref,html:"attacker"},400);
 await response({op:"publish",ref},400);
 await response({op:"preview",ref:{...ref,tenantId:other.tenantId}},403);
 pass("actual private facade, authenticated body receiver and admin/cross-campaign boundaries");
 const preview=await response({op:"preview",ref});
 if(process.env.CP_REVIEW_ARTIFACT_DIR){fs.mkdirSync(process.env.CP_REVIEW_ARTIFACT_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.CP_REVIEW_ARTIFACT_DIR,"private-reviewed-preview.html"),preview.artifact.html);}
 assert.equal(preview.privateOnly,true);assert.match(preview.artifact.html,/Powered by Catapult Launch/);
 assert.doesNotMatch(preview.artifact.html,/48271|PRIVATE RESPONDENT|DONOT/);
 const cmd={op:"create",ref,sourceDigest:preview.sourceDigest,sha256:preview.artifact.sha256,requestId:"a".repeat(64),expectedRevision:preview.revision,confirmed:true};
 await response({...cmd,artifact:preview.artifact},400);await response({...cmd,confirmed:false},400);
 await response({...cmd,sha256:"0".repeat(64)},409);
 const created=await response(cmd);assert.equal((await response(cmd)).existing,true);
 await response({...cmd,requestId:"short"},400);
 let history=await response({op:"list",ref});assert.equal(history.snapshots.length,1);
 assert.equal(history.snapshots[0].id,created.id);assert.equal(history.snapshots[0].sourceCurrent,true);
 assert.ok(!JSON.stringify(history).includes("<!doctype html>"));assert.ok(!JSON.stringify(history).includes(cmd.requestId));
 const raw=await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)});
 const registry=JSON.parse(raw),saved=registry.websiteReviews.snapshots[0];
 assert.equal(saved.html,preview.artifact.html);assert.equal(saved.sha256,websiteHash(saved.html));
 assert.equal(saved.bytes,Buffer.byteLength(saved.html));assert.equal(saved.reviewedBy,owner.email);
 assert.equal(JSON.stringify((await store.services(owner,{op:"list",ref})).requests),requestsBefore);
 assert.doesNotMatch(JSON.stringify(await store.services(owner,{op:"list",ref})),/websiteReviews|<!doctype html>/);
 pass("server-derived exact immutable HTML/hash/byte count, dedupe, private-only metadata, legacy survey preservation");
 const x=await surveyFacade.POST(new Request("https://website.example.invalid/api/campaign-platform/services",{method:"POST",headers:{"content-type":"application/json",origin:"https://website.example.invalid"},body:JSON.stringify({op:"reviewWebsiteSnapshot",ref})}));
 assert.equal(x.status,400,"generic browser service route cannot inject rendered HTML");
 for(const layout of ["standard","editorial","impact"]){
  const c=JSON.parse(original);c.info.websiteSettings.layout=layout;
  const a=renderSavedWebsite(c);assert.match(a.artifact.html,new RegExp('layout-'+layout));
  assert.match(a.artifact.html,/Powered by Catapult Launch/);
 }
 const photoCampaign=JSON.parse(original);
 photoCampaign.info.websitePhotos=[
  {id:"private",data:"data:image/jpeg;base64,/9j/AAAA",alt:"PRIVATE IMAGE 48271",caption:"PRIVATE CAPTION 48271",public:false,placement:"hero"},
  {id:"noalt",data:"data:image/jpeg;base64,/9j/AAAA",alt:"",caption:"MISSING ALT 48271",public:true,placement:"hero"},
  {id:"selected",data:"data:image/jpeg;base64,/9j/AAAA",alt:'Selected community <photo>',caption:"A community gathering",public:true,placement:"story"},
 ];
 photoCampaign.info.setup={values:{givingUrl:"https://give.example.invalid/campaign"}};
 const selected=renderSavedWebsite(photoCampaign).artifact.html;
 assert.match(selected,/Selected community &lt;photo&gt;/);assert.match(selected,/A community gathering/);
 assert.match(selected,/https:\/\/give.example.invalid\/campaign/);assert.doesNotMatch(selected,/48271|MISSING ALT/);
 assert.equal(websiteSourceDigest(JSON.stringify(JSON.parse(original))),preview.sourceDigest);
 pass("three existing layouts/attribution retained; browser cannot use trusted rendered-artifact command");
 const broken=JSON.parse(raw);broken.websiteReviews.snapshots[0].html+="changed";
 const badPort={...cp.accessPort,read:async r=>r.id===servicesId(ref.id)?JSON.stringify(broken):cp.accessPort.read(r)};
 await assert.rejects(new CampaignServices(new CampaignAccess(badPort),badPort).listWebsiteReviews(owner,ref),e=>e.code==="unavailable");
 assert.equal(validWebsiteReviews(broken.websiteReviews),false);
 assert.equal(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),raw);
 await store.saveCampaign(owner,{...JSON.parse(original),goal:3000000});
 await response(cmd,409);history=await response({op:"list",ref});assert.equal(history.snapshots[0].sourceCurrent,false);
 assert.equal(JSON.parse(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)})).websiteReviews.snapshots[0].html,saved.html);
 await store.saveCampaign(owner,JSON.parse(original));
 pass("corrupt history fails closed; changed source refuses stale create without mutating original artifact");
 const w={op:"withdraw",ref,id:created.id,sha256:created.sha256,reason:"Replace outdated draft",expectedRevision:history.revision};
 session=staff;await response(w,403);session=owner;
 await response({...w,sha256:"f".repeat(64)},409);await response(w);
 assert.equal((await response(w)).existing,true);
 await response({...w,reason:"Changed historical reason"},409);
 const afterWithdraw=JSON.parse(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)})).websiteReviews;
 assert.deepEqual(afterWithdraw.snapshots[0],saved);assert.equal(afterWithdraw.withdrawals.length,1);
 assert.equal((await response(cmd)).id,created.id,"replay does not silently restore withdrawn review");
 history=await response({op:"list",ref});assert.equal(history.snapshots[0].withdrawal.reason,w.reason);
 pass("append-only exact-artifact withdrawal, safe replay, immutable original, no hosted/unpublish claim");
 const p2=await response({op:"preview",ref}),parallel={...cmd,requestId:"c".repeat(64),expectedRevision:p2.revision};
 const outcomes=await Promise.all([1,2].map(()=>facade.POST(new Request("https://website.example.invalid/api/campaign-platform/website-review",{method:"POST",headers:{"content-type":"application/json",origin:"https://website.example.invalid"},body:JSON.stringify(parallel)}))));
 assert.ok(outcomes.some(r=>r.status===200));assert.ok(outcomes.every(r=>[200,409].includes(r.status)));
 const replay=await response(parallel);assert.equal(replay.existing,true);
 history=await response({op:"list",ref});assert.equal(history.snapshots.length,2);
 const trustedReplay={op:"reviewWebsiteSnapshot",ref,sourceDigest:preview.sourceDigest,artifact:{...preview.artifact,html:preview.artifact.html+" ",sha256:websiteHash(preview.artifact.html+" "),bytes:preview.artifact.bytes+1},requestId:parallel.requestId,expectedRevision:history.revision,confirmed:true};
 await assert.rejects(store.services(owner,trustedReplay),e=>e.code==="conflict");
 pass("concurrent create CAS produces one immutable review; changed-content request replay refused");
 // Real atomic receiver commit sees source and ACL changes after the snapshot.
 await store.access(owner,{op:"member",ref,email:staff.email,role:"administrator"});
 let intercepted=false;
 const racingPort={...cp.accessPort,commit:async c=>{
  if(c.services&&!intercepted){intercepted=true;await store.access(owner,{op:"member",ref,email:staff.email,role:"viewer"});}
  return cp.accessPort.commit(c);
 }};
 const current=renderSavedWebsite(await store.getCampaign(owner,ref.id));
 const trusted={op:"reviewWebsiteSnapshot",ref,...current,requestId:"b".repeat(64),expectedRevision:history.revision,confirmed:true};
 const beforeRace=await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)});
 await assert.rejects(new CampaignServices(new CampaignAccess(racingPort),racingPort).reviewWebsiteSnapshot(staff,trusted),e=>["denied","conflict"].includes(e.code));
 assert.equal(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),beforeRace);
 let sourceRace=false;
 const sourcePort={...cp.accessPort,commit:async c=>{
  if(c.services&&!sourceRace){sourceRace=true;await store.saveCampaign(owner,{...JSON.parse(original),name:"Changed after snapshot"});}
  return cp.accessPort.commit(c);
 }};
 await assert.rejects(new CampaignServices(new CampaignAccess(sourcePort),sourcePort).reviewWebsiteSnapshot(owner,trusted),e=>e.code==="conflict");
 assert.equal(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),beforeRace);
 await store.saveCampaign(owner,JSON.parse(original));
 pass("actual receiver CAS denies in-flight downgraded administrator and changed-source writes");
 // Deferred account change after authenticated campaign load cannot return preview or create.
 const realStore=store;store=Object.create(realStore);store.getCampaign=async(...args)=>{const c=await realStore.getCampaign(...args);session=other;return c;};
 session=owner;await response({op:"preview",ref},403);store=realStore;session=owner;
 assert.equal(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),beforeRace);
 assert.equal(JSON.stringify(await store.getCampaign(owner,ref.id)),original);
 const memory=new MemoryStore();await memory.createAccount(owner.email,"fictional-password-only",owner.tenantId);await memory.saveCampaign(owner,body);
 const mh=await memory.services(owner,{op:"listWebsiteReviews",ref});
 const ma=renderSavedWebsite(await memory.getCampaign(owner,ref.id));
 await memory.services(owner,{...trusted,...ma,expectedRevision:mh.revision});
 assert.equal((await memory.services(owner,{op:"listWebsiteReviews",ref})).snapshots.length,1);
 pass("post-await session denial, unchanged source bytes, memory/real receiver parity");
 assert.ok(storeCalls>0);console.log(`PASS ${checks} focused private website review checks; zero live publication/provider/mail/payment calls.`);
})().catch(e=>{console.error(e);process.exitCode=1});
