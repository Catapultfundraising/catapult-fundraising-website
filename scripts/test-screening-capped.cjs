// Fictional storage/driver/provider only. NEVER opens SQL or provider network.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
const web=process.cwd(),backend=process.env.CP_BACKEND_FIXTURE_ROOT;if(!backend)throw Error("Set exact backend fixture root");
const load=Module._load;let session=null,store,webScope=null,backScope=null,acceptScope=null,search=false,read=false;
let time=1800000000000,sqlConstructed=0,sqlConnected=0,sqlClosed=0,sharedSql=0,wire=[],queries=[],failNext=null;
const actor={email:"capped-owner@example.invalid",tenantId:"capped-owner"},ref={tenantId:actor.tenantId,id:"fictional-capped"};
const target={configuredServer:"fictional-sql.example.invalid",observedServer:"fictional-sql",database:"Fictional-only",principal:"fictional-app"};
const releases={website:"a".repeat(40),backend:"b".repeat(40)};
const runtime=side=>({environment:"preview",branch:side==="website"?"campaign-platform-slice":"feat/campaign-platform-store",release:releases[side]});
const accounts=new Map(),rows=new Map();const key=(t,id)=>`${t}/${id}`;
let observed={serverName:target.observedServer,databaseName:target.database,principalName:target.principal,
 accountsObject:1,campaignsObject:2,accountRead:1,campaignRead:1,campaignInsert:1,campaignUpdate:1};
function sqlError(number){return Object.assign(Error("Fictional SQL failure"),{number});}
class FictionalPool{
 constructor(){sqlConstructed++;this.config={server:target.configuredServer,database:target.database,user:target.principal};}
 async connect(){sqlConnected++;return this;}async close(){sqlClosed++;}
 request(){const p={};return {input(k,v){p[k]=v;return this;},query:async text=>{
  queries.push(text);assert.doesNotMatch(text,/\b(?:CREATE|ALTER|DROP)\s+(?:TABLE|INDEX|SCHEMA)/i,"No DDL");
  if(failNext){const n=failNext;failNext=null;throw sqlError(n);}
  if(text.includes("SERVERPROPERTY"))return {recordset:[{...observed}]};
  if(text.startsWith("SELECT email,tenant_id")){const a=accounts.get(p.e);return {recordset:a?[{email:a.email,tenant_id:a.tenantId}]:[]};}
  if(text.startsWith("SELECT TOP (2)"))return {recordset:Array.from(accounts.values()).filter(a=>a.tenantId===p.t).map(a=>({email:a.email}))};
  if(text.startsWith("SELECT body")){const b=rows.get(key(p.t,p.i));return {recordset:b===undefined?[]:[{body:b}]};}
  if(text.startsWith("SELECT id,body"))return {recordset:Array.from(rows).filter(([k])=>k.startsWith(p.t+"/")&&!/\/cp-(?:acl|screen|services)-/.test(k)).map(([k,body])=>({id:k.split("/")[1],body}))};
  if(text.startsWith("SELECT tenant_id,id,body"))return {recordset:Array.from(rows).filter(([k])=>k.includes("/cp-acl-")).map(([k,body])=>({tenant_id:k.split("/")[0],id:k.split("/")[1],body}))};
  assert.match(text,/BEGIN TRANSACTION/);assert.match(text,/IF @@TRANCOUNT>0 ROLLBACK TRANSACTION/);
  const before=new Map(rows),get=(t,i)=>rows.get(key(t,i))??null,set=(t,i,v)=>rows.set(key(t,i),v);
  try{
   if(accounts.get(p.actorEmail)?.tenantId!==p.actorTenant)throw sqlError(51001);
   if(get(p.t,p.acl)!==p.expected)throw sqlError(51002);
   if(p.creating&&get(p.t,p.i)!==null)throw sqlError(51002);
   if(!p.creating&&get(p.t,p.i)===null)throw sqlError(51003);
   if(p.checkBody&&get(p.t,p.i)!==p.expectedBody)throw sqlError(51002);
   for(const [next,expected,id,t]of [[p.screenNext,p.screenExpected,p.screenId,p.t],[p.testNext,p.testExpected,p.testId,p.testTenant],[p.serviceNext,p.serviceExpected,p.serviceId,p.t]]){
    if(next!==null&&next!==undefined){if(get(t,id)!==expected)throw sqlError(51002);set(t,id,next);}
   }
   if(p.next!==null)set(p.t,p.acl,p.next);
   if(p.body!==null){if(p.name===null)throw sqlError(515);set(p.t,p.i,p.body);}
  }catch(e){rows.clear();for(const [k,v]of before)rows.set(k,v);throw e;}
  return {recordset:[]};
 }};}
}
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
Module._load=function(n,p,main){
 const b=p?.filename.startsWith(backend);
 if(n==="server-only")return {};
 if(n==="mssql")return {ConnectionPool:FictionalPool};
 if(b&&n==="next/server")n=require.resolve(n,{paths:[web]});
 if(b&&n==="@/lib/db")return {getDb:()=>({kind:"memory"})};
 if(b&&n==="@/lib/db/mssql")return {q:()=>{sharedSql++;throw Error("Shared SQL forbidden")},qOnce:()=>{sharedSql++;throw Error("Shared SQL forbidden")}};
 if(n.endsWith("screening-test-config.server")||n.endsWith("screening-test-config.server.ts"))return {
  reviewedScreeningTestScope:()=>b?backScope:webScope,reviewedStorageAcceptanceScope:()=>acceptScope,
  reviewedTestOperations:()=>({allowSearch:search,allowRead:read}),previewReleaseIdentity:()=>runtime(b?"backend":"website")
 };
 if(n==="@/lib/campaign-platform/server")return {getStore:async()=>store,currentSession:async()=>session};
 if(n.startsWith("@/"))n=path.join(b?backend:web,n.slice(2));
 return load.call(this,n,p,main);
};
const {MemoryStore}=require("../lib/campaign-platform/store.ts");
const {CampaignAccess,screeningTestBudgetRef,aclId}=require("../lib/campaign-platform/access-model.ts");
const {CampaignScreening,runScreening,screeningId}=require("../lib/campaign-platform/screening-model.ts");
const policy=require("../lib/campaign-platform/screening-test-policy.ts");
const {screeningSource}=require("../lib/campaign-platform/screening-source.ts");
const {CappedScreeningCoordinator,createApprovedTestProvider}=require("../lib/campaign-platform/capped-screening.server.ts");
const {createApprovedCampaignSql}=require(path.join(backend,"lib/campaign-platform/campaign-sql.server.ts"));
const {runStorageAcceptance}=require(path.join(backend,"lib/campaign-platform/storage-acceptance.server.ts"));
const {runCappedScreeningCommand}=require(path.join(backend,"lib/campaign-platform/capped-screening-backend.server.ts"));
const backendPost=require(path.join(backend,"app/api/campaign-platform/route.ts")).POST;
const publicRoute=require("../app/api/campaign-platform/screening-test/route.ts");
const {EngageStore}=require("../lib/campaign-platform/engage-store.ts");
const body=(id=ref.id)=>({id,name:"Fictional capped test",goal:5000000,constituents:[{cptid:100001,recordKey:"fictional-a",name:"Fictional Example",state:"NV",profile:{first:"Fictional",last:"Example"}}],
 prospects:[],gifts:[{donor:"Fictional Example",amount:321,kind:"gift",origin:"manual",date:null}],edits:{"fictional-a":{ask:54321}},notes:{"fictional-a":[{text:"Retained synthetic note"}]}});
function scopeFor(manifest,campaign=ref){return {version:1,actor,ref:campaign,cptid:100001,recordKey:manifest.recordKey,requestId:manifest.id,inputDigest:manifest.inputDigest,
 previousDsDigest:policy.testHash(manifest.previousDs),issuedAt:time-1000,expiresAt:time+60000,websiteRelease:releases.website,backendRelease:releases.backend,target,
 tariffs:{searchCeilingCents:50,readCeilingCents:25,evidenceSha256:"c".repeat(64),verifiedAt:time-2000}};}
async function fixture(){
 const s=new MemoryStore();await s.createAccount(actor.email,"fictional-password-only",actor.tenantId);await s.saveCampaign(actor,body());
 const q=await s.screening(actor,{op:"prepare",ref,cptid:100001}),registry=JSON.parse(await s.port.read({tenantId:ref.tenantId,id:screeningId(ref.id)})),scope=scopeFor(registry.requests.find(r=>r.id===q.id));
 const call=(c,who=actor,sc=scope)=>runScreening(new CampaignScreening(new CampaignAccess(s.port,()=>time),s.port,()=>time,sc),who,{ref,...c,testScopeDigest:policy.testScopeDigest(sc)});
 const adapter={screening:(who,c)=>runScreening(new CampaignScreening(new CampaignAccess(s.port,()=>time),s.port,()=>time,scope),who,c)};
 const coor=(provider,extra={})=>new CappedScreeningCoordinator(adapter,scope,{now:()=>time,runtime:()=>runtime("website"),allowSearch:true,allowRead:true,provider,...extra});
 return {s,scope,call,coor};
}
const denied=e=>["denied","invalid","conflict","unavailable","expired"].includes(e.code);
let groups=0;const pass=s=>{groups++;console.log("PASS "+s);};
const request=b=>new Request("https://website.example.invalid/api/campaign-platform/screening-test",{method:"POST",headers:{"content-type":"application/json",origin:"https://website.example.invalid"},body:JSON.stringify(b)});
process.env.PORTAL_WRITE_SECRET="fictional-store-test-secret-only";process.env.ENGAGE_CAMPAIGN_URL="https://backend.example.invalid/api/campaign-platform";
process.env.AZURE_SQL_CONNECTION="Fictional opaque driver input only";process.env.VERCEL_ENV="preview";process.env.VERCEL_GIT_COMMIT_REF="feat/campaign-platform-store";process.env.VERCEL_GIT_COMMIT_SHA=releases.backend;
const originalNow=Date.now;Date.now=()=>time;
global.fetch=async(url,init)=>{assert.equal(url,process.env.ENGAGE_CAMPAIGN_URL,"No external network");wire.push(JSON.parse(init.body));return backendPost(new Request(url,init));};
(async()=>{
 const f=await fixture();assert(policy.validScreeningTestScope(f.scope));
 let keyReads=0;
 for(const sc of [null,{...f.scope,tariffs:{...f.scope.tariffs,readCeilingCents:26}},{...f.scope,target:{...target,extra:"no"}},{...f.scope,expiresAt:time}]){
  assert.throws(()=>createApprovedTestProvider(sc,{runtime:()=>runtime("website"),allowSearch:true,allowRead:true,key:()=>{keyReads++;return "fictional"}}),denied);
 }
 assert.throws(()=>createApprovedTestProvider(f.scope,{runtime:()=>runtime("website"),allowSearch:false,allowRead:false,key:()=>{keyReads++;return "fictional"}}),denied);
 assert.equal(keyReads,0);
 let connectionReads=0;assert.throws(()=>createApprovedCampaignSql(null,{connection:()=>{connectionReads++;return "never"}}));assert.equal(connectionReads,0);
 store=new EngageStore();session=actor;
 for(const op of ["status","submit","recover"]){const r=await publicRoute.POST(request({op}));assert.equal(r.status,503);assert.equal(r.headers.get("cache-control"),"no-store");}
 assert.equal((await publicRoute.POST(request({op:"submit",scope:f.scope}))).status,400);
 await assert.rejects(store.screening(actor,{op:"testClaim",ref,id:f.scope.requestId,mode:"submit",testScopeDigest:policy.testScopeDigest(f.scope)}),denied);
 const acceptanceOff=await backendPost(new Request(process.env.ENGAGE_CAMPAIGN_URL,{method:"POST",headers:{authorization:`Bearer ${process.env.PORTAL_WRITE_SECRET}`},body:JSON.stringify({action:"campaignStorageAcceptance",actor,scenario:"preflight"})}));assert.equal(acceptanceOff.status,503);
 assert.equal(sqlConstructed,0);assert.equal(sharedSql,0);
 pass("absent config, unknown tariff/scope/window and source gates: no key, SQL constructor, shared pool or provider");
 const approval={target,backendRelease:releases.backend,issuedAt:time-1,expiresAt:time+1000};
 let connects=sqlConnected;
 const bad=createApprovedCampaignSql(approval,{runtime:()=>runtime("backend"),poolFactory:()=>{const p=new FictionalPool();p.config.database="Wrong";return p;}});
 await assert.rejects(bad.ensure(),e=>e.stage==="configured-target");assert.equal(sqlConnected,connects);await bad.close();
 observed.databaseName="Wrong";const obs=createApprovedCampaignSql(approval,{runtime:()=>runtime("backend")});await assert.rejects(obs.ensure(),e=>e.stage==="observed-target");await obs.close();observed.databaseName=target.database;
 observed.campaignUpdate=0;const noPermission=createApprovedCampaignSql(approval,{runtime:()=>runtime("backend")});await assert.rejects(noPermission.ensure(),e=>e.stage==="objects-permissions");await noPermission.close();observed.campaignUpdate=1;
 const once=createApprovedCampaignSql(approval,{runtime:()=>runtime("backend")});await once.ensure();const before=queries.length;failNext=515;
 await assert.rejects(once.qOnce("SELECT body FROM engage.cp_campaigns WHERE tenant_id=@t AND id=@i",{t:ref.tenantId,i:ref.id}),e=>e.number===515);assert.equal(queries.length,before+1);assert.equal(once.failureNumber(),515);await once.close();
 pass("dedicated no-DDL configured+observed target/object/permission guards and nonretry safe error number");
 let sends=0;await assert.rejects(f.coor({submit:async()=>{sends++;throw Error("Fictional timeout")},readStored:async()=>null}).execute(actor,"submit"),denied);
 assert.equal(sends,1);let status=await f.call({op:"testStatus"});assert.equal(status.searchesReserved,1);assert.equal(status.ceilingCentsReserved,50);
 const ordinary=new CampaignScreening(new CampaignAccess(f.s.port,()=>time),f.s.port,()=>time);
 await assert.rejects(ordinary.claim(actor,ref,f.scope.requestId,"recover"),denied);
 for(let n=0;n<2;n++)await f.coor({submit:async()=>{throw Error("No resend")},readStored:async()=>{sends++;return null}}).execute(actor,"recover");
 status=await f.call({op:"testStatus"});assert.equal(status.readsReserved,2);assert.equal(status.ceilingCentsReserved,100);
 await assert.rejects(f.coor({submit:async()=>null,readStored:async()=>{sends++;return null}}).execute(actor,"recover"),denied);assert.equal(sends,3);
 assert.deepEqual((await f.s.getCampaign(actor,ref.id)).gifts,body().gifts);
 const changed={...f.scope,expiresAt:f.scope.expiresAt+1000};await assert.rejects(f.call({op:"testStatus"},actor,changed),denied);
 const ref2={...ref,id:"second-fictional-campaign"};await f.s.saveCampaign(actor,body(ref2.id));const q2=await f.s.screening(actor,{op:"prepare",ref:ref2,cptid:100001});
 const reg2=JSON.parse(await f.s.port.read({tenantId:ref2.tenantId,id:screeningId(ref2.id)})),scope2=scopeFor(reg2.requests.find(r=>r.id===q2.id),ref2);
 await assert.rejects(runScreening(new CampaignScreening(new CampaignAccess(f.s.port,()=>time),f.s.port,()=>time,scope2),actor,{op:"testClaim",ref:ref2,id:q2.id,mode:"submit",testScopeDigest:policy.testScopeDigest(scope2)}),denied);
 assert.equal((await f.s.listCampaigns(actor)).length,2);await assert.rejects(f.s.getCampaign(actor,screeningTestBudgetRef.id,screeningTestBudgetRef.tenantId));
 pass("restart/ambiguity retains 1 search + 2 reads/$1; ordinary protocol/config/new campaign cannot reset or bypass fixed ledger");
 const race=await fixture();let entered,release;const enteredP=new Promise(r=>entered=r),wait=new Promise(r=>release=r);let providerCalls=0;
 const provider={submit:async()=>{providerCalls++;entered();await wait;return null;},readStored:async()=>null};
 const first=race.coor(provider).execute(actor,"submit");await enteredP;
 await assert.rejects(race.coor(provider).execute(actor,"submit"),denied);release();await first;assert.equal(providerCalls,1);
 const expires=await fixture(),prior=time;expires.scope.expiresAt=time+1;
 await expires.coor({submit:async()=>{time+=2;return null;},readStored:async()=>null}).execute(actor,"submit");
 assert.equal((await expires.call({op:"testStatus"})).searchesReserved,1);await assert.rejects(expires.coor(provider).execute(actor,"recover"),denied);time=prior;
 const broken=await fixture();await broken.coor({submit:async()=>null,readStored:async()=>null}).execute(actor,"submit");
 broken.s.aclRows.delete(key(screeningTestBudgetRef.tenantId,screeningTestBudgetRef.id));await assert.rejects(broken.call({op:"testStatus"}),denied);
 pass("deferred concurrency invokes provider once; expiry permits original receipt only; missing global anchor fails closed");
 const stale=await fixture(),staleBody=await stale.s.getCampaign(actor,ref.id);
 staleBody.constituents[0].profile.first="Different supplied identity";await stale.s.saveCampaign(actor,staleBody);
 let staleSends=0;await assert.rejects(stale.coor({submit:async()=>{staleSends++;return null},readStored:async()=>null}).execute(actor,"submit"),denied);
 assert.equal(staleSends,0);assert.equal((await stale.call({op:"testStatus"})).searchesReserved,0);
 const revoked=await fixture(),delegate={email:"capped-delegate@example.invalid",tenantId:"capped-delegate"};
 await revoked.s.createAccount(delegate.email,"fictional-password-only",delegate.tenantId);
 const invite=await revoked.s.access(actor,{op:"invite",ref,email:delegate.email,role:"administrator"});await revoked.s.access(delegate,{op:"redeem",token:invite.token});
 revoked.scope.actor=delegate;let deniedSends=0;
 const revokeStore={screening:async(who,c)=>{
  const answer=await runScreening(new CampaignScreening(new CampaignAccess(revoked.s.port,()=>time),revoked.s.port,()=>time,revoked.scope),who,c);
  if(c.op==="testClaim")await revoked.s.access(actor,{op:"member",ref,email:delegate.email,role:null});
  return answer;
 }};
 const revokeCoor=new CappedScreeningCoordinator(revokeStore,revoked.scope,{now:()=>time,runtime:()=>runtime("website"),allowSearch:true,allowRead:true,
  provider:{submit:async()=>{deniedSends++;return null},readStored:async()=>null}});
 await assert.rejects(revokeCoor.execute(delegate,"submit"),denied);assert.equal(deniedSends,0);
 const reserved=JSON.parse(await revoked.s.port.read(screeningTestBudgetRef));assert.equal(reserved.reservations.length,1);assert.equal(reserved.reservations[0].outcome,null);
 pass("changed identity sends/reserves zero; revoke between claim and wire sends zero but retains original uncertain ceiling");
 for(const boundary of ["expiry","release"]){
  const delayed=await fixture(),beforeTime=time;let enteredValidation,releaseValidation,edgeRuntime=runtime("website"),edgeCalls=0;
  const enteredValidationP=new Promise(r=>enteredValidation=r),waitValidation=new Promise(r=>releaseValidation=r);
  const delayedStore={screening:async(who,c)=>{
   const answer=await runScreening(new CampaignScreening(new CampaignAccess(delayed.s.port,()=>time),delayed.s.port,()=>time,delayed.scope),who,c);
   if(c.op==="testValidate"){enteredValidation();await waitValidation;}
   return answer;
  }};
  const delayedCoor=new CappedScreeningCoordinator(delayedStore,delayed.scope,{now:()=>time,runtime:()=>edgeRuntime,allowSearch:true,allowRead:true,
   provider:{submit:async()=>{edgeCalls++;return null},readStored:async()=>{edgeCalls++;return null}}});
  const pending=delayedCoor.execute(actor,"submit");await enteredValidationP;
  if(boundary==="expiry")time=delayed.scope.expiresAt;else edgeRuntime={...edgeRuntime,release:"d".repeat(40)};
  releaseValidation();await assert.rejects(pending,denied);assert.equal(edgeCalls,0,`${boundary} crossed during validation must stop at wire edge`);
  const budget=JSON.parse(await delayed.s.port.read(screeningTestBudgetRef));assert.equal(budget.reservations.length,1);
  assert.equal(budget.reservations[0].ceilingCents,50);assert.equal(budget.reservations[0].outcome,"ambiguous");time=beforeTime;
 }
 pass("deferred authoritative validation across expiry/release sends zero at wire edge and retains full uncertain reservation");
 // REAL sender -> receiver -> real transaction factory -> fictional SQL driver.
 accounts.set(actor.email,actor);rows.set(key(ref.tenantId,ref.id),JSON.stringify(body()));
 const backendModel=require(path.join(backend,"lib/campaign-platform/screening-model.ts")),cp=require(path.join(backend,"lib/campaignPlatform.ts"));
 const conn=createApprovedCampaignSql(approval,{runtime:()=>runtime("backend")}),port=cp.campaignAccessPort(conn),BackAccess=require(path.join(backend,"lib/campaign-platform/access-model.ts")).CampaignAccess;
 const bs=new backendModel.CampaignScreening(new BackAccess(port,()=>time),port,()=>time);const prep=await bs.prepare(actor,ref,100001);
 const br=JSON.parse(await port.read({tenantId:ref.tenantId,id:screeningId(ref.id)}));backScope=scopeFor(br.requests.find(r=>r.id===prep.id));webScope=structuredClone(backScope);await conn.close();
 search=true;read=true;let calls=0;
 const composed=new CappedScreeningCoordinator(store,webScope,{now:()=>time,runtime:()=>runtime("website"),allowSearch:true,allowRead:true,provider:{
  submit:async()=>{calls++;throw Error("Fictional ambiguous")},readStored:async()=>{calls++;return null}
 }});
 await assert.rejects(composed.execute(actor,"submit"),denied);await composed.execute(actor,"recover");await composed.execute(actor,"recover");
 await assert.rejects(composed.execute(actor,"recover"),denied);assert.equal(calls,3);
 const liveStatus=await publicRoute.POST(request({op:"status"}));assert.equal(liveStatus.status,200);assert.equal((await liveStatus.json()).ceilingCentsReserved,100);
 assert(wire.some(b=>b.command?.op==="testClaim"&&b.command.testScopeDigest===policy.testScopeDigest(webScope)));
 assert.equal(sharedSql,0);assert(rows.has(key(screeningTestBudgetRef.tenantId,screeningTestBudgetRef.id)));
 const saved=JSON.parse(rows.get(key(ref.tenantId,ref.id)));assert.deepEqual(saved,body());
 pass("composed public status + real EngageStore/body/backend/transaction/capped reservation; no shared-pool fallback or source changes");
 const synActor={email:"storage-test@example.invalid",tenantId:"cp-storage-test-fictional"},synRef={tenantId:synActor.tenantId,id:"cp-storage-test-fictional"};
 const synBody={...body(synRef.id),name:"Fictional screening storage acceptance",screeningStorageAcceptance:{syntheticOnly:true}};
 accounts.set(synActor.email,synActor);rows.set(key(synRef.tenantId,synRef.id),JSON.stringify(synBody));
 const src=screeningSource(JSON.stringify(synBody),100001),scope={version:1,syntheticOnly:true,actor:synActor,ref:synRef,cptid:100001,inputDigest:policy.testHash(src.identity),
  bodyDigest:policy.testHash(JSON.stringify(synBody)),target,issuedAt:time-1,expiresAt:time+60000,websiteRelease:releases.website,backendRelease:releases.backend};
 const options={scope,now:()=>time,runtime:()=>runtime("backend")};
 const sz=rows.size;assert.equal((await runStorageAcceptance(synActor,"preflight",options)).mutated,false);assert.equal(rows.size,sz);
 const verdict=await runStorageAcceptance(synActor,"transaction",options);assert.equal(verdict.rollbackNumber,515);assert.equal(verdict.rollbackBytesEqual,true);assert.equal(verdict.claimWinners,1);
 await assert.rejects(runStorageAcceptance(synActor,"transaction",options),denied);await assert.rejects(runStorageAcceptance(synActor,"arbitrary-sql",options),denied);
 const primary=Error("Synthetic primary stage"),cleanup=Error("Synthetic cleanup stage");let closed=0;
 const failingConnection=()=>({ensure:async()=>{},q:async()=>{throw primary},qOnce:async()=>{throw primary},
  failureNumber:()=>null,close:async()=>{closed++;throw cleanup}});
 await assert.rejects(runStorageAcceptance(synActor,"preflight",{...options,connection:failingConnection}),e=>e===primary);
 await assert.rejects(runCappedScreeningCommand(actor,{op:"testStatus",ref,testScopeDigest:policy.testScopeDigest(backScope)},
  {scope:backScope,now:()=>time,runtime:()=>runtime("backend"),connection:failingConnection}),e=>e===primary);
 assert.equal(closed,2);
 assert.equal(sharedSql,0);assert(sqlConnected>0);assert(sqlClosed>0);
 pass("closed synthetic acceptance uses actual owner: claim CAS, reviewed evidence/source preservation, post-write 515 rollback byte proof, no reset/replay");
 pass("acceptance and capped helper cleanup failures cannot replace the original failing stage");
 console.log(`${groups}/${groups} capped/default-off groups passed. Fake SQL driver only: NOT actual-engine acceptance. No real provider/SQL/config/credential activation.`);
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{Date.now=originalNow;});
