// Real EngageStore -> real backend POST -> real backend memory storage.
// No real provider/network, SQL engine, provisioned runtime or paid credit.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript"),Module=require("node:module");
const backend=process.env.CP_BACKEND_FIXTURE_ROOT;
if(!backend)throw Error("Set exact backend fixture root");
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
process.env.PORTAL_WRITE_SECRET="fictional-transport-secret-only";
process.env.ENGAGE_CAMPAIGN_URL="https://backend.example.invalid/api/campaign-platform";
const backendPost=require(path.join(backend,"app/api/campaign-platform/route.ts")).POST;
const {EngageStore}=require(path.join(web,"lib/campaign-platform/engage-store.ts"));
const {ScreeningCoordinator}=require(path.join(web,"lib/campaign-platform/screening-coordinator.server.ts"));
const {screeningId}=require(path.join(web,"lib/campaign-platform/screening-model.ts"));
const screeningRoute=require(path.join(web,"app/api/campaign-platform/screening/route.ts"));
const campaigns=require(path.join(web,"app/api/campaign-platform/campaigns/route.ts"));
const access=require(path.join(web,"app/api/campaign-platform/access/route.ts"));
store=new EngageStore();const wire=[];
global.fetch=async(url,init)=>{assert.equal(url,process.env.ENGAGE_CAMPAIGN_URL,"No external network");wire.push(JSON.parse(init.body));return backendPost(new Request(url,init))};
const req=(b,route="screening")=>new Request(`https://website.example.invalid/api/campaign-platform/${route}`,{method:"POST",headers:{"content-type":"application/json",origin:"https://website.example.invalid"},body:JSON.stringify(b)});
const owner={email:"screen-owner@example.invalid",tenantId:"screen-owner"},staff={email:"screen-staff@example.invalid",tenantId:"screen-staff"},viewer={email:"screen-viewer@example.invalid",tenantId:"screen-viewer"},other={email:"screen-other@example.invalid",tenantId:"screen-other"};
const ref={tenantId:owner.tenantId,id:"fictional-screen-campaign"};
const body={id:ref.id,name:"Fictional transport",createdAt:"",goal:2500000,prospects:[],gifts:[{donor:"Fictional Anne Example",amount:123,kind:"gift",origin:"manual",date:null}],
 constituents:[{cptid:100001,recordKey:"person-a",name:"Fictional Anne Example",state:"NV",given:123,profile:{id:"A",first:"Fictional-Anne",last:"Example",addr1:"123 Fictional-Only Way"}}],
 edits:{"person-a":{ask:10000,solicitor:"Fictional solicitor"}}};
const importOwner=require(path.join(web,"lib/campaign-platform/tenant.ts"));
const sourceTable=importOwner.readTable("Prospect ID,Full name,FY 2024,FY 2025,Pertinent fact\r\nA,Fictional Anne Example,1000,2000,Retained original field\r\n");
const sourceMap=importOwner.autoMap(sourceTable.headers,importOwner.GIFT_FIELDS);
body.sourceImports=require(path.join(web,"lib/campaign-platform/import-data.ts")).captureImport(body,sourceTable,sourceMap).sourceImports;
body.constituents[0].annualGiving=importOwner.buildGifts(sourceTable.rows,sourceMap,sourceTable.headers).constituents[0].annualGiving;
body.constituents[0].profile.zip="00001-1234";
const result={source:"donorsearch",identityReview:"required",capacityHorizonYears:5,estimatedCapacity:250000,rating:"B",hasDetailedRecords:true,
 identityEvidence:[{section:"Real estate owner",name:"Fictional-Anne Example",address:"123 Fictional-Only Way",city:"",state:"NV",quality:"1"}]};
async function status(p,n){const r=await p;assert.equal(r.status,n,JSON.stringify(await r.clone().json()));return r}
(async()=>{
 for(const s of [owner,staff,viewer,other])await store.createAccount(s.email,"fictional-password-123",s.tenantId);
 session=owner;await status(campaigns.POST(req(body,"campaigns")),200);
 for(const [s,role] of [[staff,"staff"],[viewer,"viewer"]]){
  const i=await store.access(owner,{op:"invite",ref,email:s.email,role});await store.access(s,{op:"redeem",token:i.token});
 }
 // Runtime facade remains off and cannot expose internal claim/finish protocol.
 const before=wire.length;
 await status(screeningRoute.POST(req({op:"prepare",ref,cptid:100001})),503);
 assert.equal(wire.length,before,"disabled facade does not even create a manifest");
 for(const op of ["claim","validate","finish"])await status(screeningRoute.POST(req({op,ref})),400);
 await status(access.POST(req({op:"screening",ref},"access")),400);
 const service=new ScreeningCoordinator(store,{enabled:true,allowPaidSubmission:true,allowStoredRead:true,provider:{
  submit:async(id,input)=>{assert.equal(input.homeZip,"00001");calls.submit++;throw Error("Fictional ambiguous vendor timeout")},
  readStored:async()=>{calls.read++;return result}
 }});
 const calls={submit:0,read:0};
 const prepared=await service.execute(owner,ref,{op:"prepare",cptid:100001});
 await assert.rejects(service.execute(staff,ref,{op:"submit",id:prepared.id}),e=>e.code==="unavailable");
 assert.equal(calls.submit,1);
 await assert.rejects(service.execute(owner,ref,{op:"submit",id:prepared.id}),e=>e.code==="conflict");
 assert.equal(calls.submit,1,"ambiguous submission never resent");
 await service.execute(staff,ref,{op:"recover",id:prepared.id});assert.equal(calls.read,1);
 assert.equal((await store.getCampaign(owner,ref.id)).constituents[0].ds,undefined,"result is not automatically applied");
 for(const s of [viewer,other])await assert.rejects(service.execute(s,ref,{op:"list"}),e=>e.code==="denied");
 await service.execute(staff,ref,{op:"review",id:prepared.id,decision:"accept",reason:"Reviewed supplied fictional owner/address",confirmed:true});
 const accepted=await store.getCampaign(owner,ref.id);
 assert.equal(accepted.constituents[0].ds.capacity,250000);assert.deepEqual(accepted.gifts,body.gifts);assert.deepEqual(accepted.edits,body.edits);
 session=staff;await status(campaigns.POST(req({...body,name:"Later stale browser save",access:accepted.access},"campaigns")),200);
 const saved=await store.getCampaign(owner,ref.id);assert.equal(saved.name,"Later stale browser save");
 assert.deepEqual(saved.sourceImports,body.sourceImports,"exact original file survives real sender/backend body");
 assert.deepEqual(saved.constituents[0].annualGiving,body.constituents[0].annualGiving);
 assert.equal(saved.constituents[0].profile.zip,"00001-1234");
 assert.deepEqual(saved.constituents[0].ds,accepted.constituents[0].ds,"ordinary stale save preserves reviewed evidence");
 assert.equal((await store.listCampaigns(owner)).length,1);
 const list=await service.execute(owner,ref,{op:"list"});
 assert.doesNotMatch(JSON.stringify(list),/"token"|"hash"|"previousDs"/);
 assert.doesNotMatch(JSON.stringify(await store.access(owner,{op:"team",ref})),new RegExp(prepared.id));
 assert.doesNotMatch(JSON.stringify(saved),/"inputDigest":".*","claim"|launch-screening-v1/);
 await assert.rejects(store.getCampaign(owner,screeningId(ref.id)));
 await assert.rejects(store.saveCampaign(owner,{...body,id:screeningId(ref.id)}));
 await assert.rejects(store.screening(owner,{op:"list",ref:{...ref,id:screeningId(ref.id)}}));
 await store.access(owner,{op:"member",ref,email:staff.email,role:null});
 await assert.rejects(service.execute(staff,ref,{op:"review",id:prepared.id,decision:"reject",reason:"Revoked",confirmed:true}),e=>e.code==="denied");
 assert.equal((await store.getCampaign(owner,ref.id)).constituents[0].ds.confidence,"high");
 assert.ok(wire.some(x=>x.action==="campaignScreening"&&x.actor.email===staff.email&&x.command.op==="review"),"real nested request body used");
 assert.deepEqual(calls,{submit:1,read:1});
 // Reproduce the manual-identity race through the actual remote body/receiver,
 // not only the local form fingerprint.
 const beforeIdentity=await store.getCampaign(owner,ref.id);
 const {correctIdentity,IDENTITY_FIELDS}=require(path.join(web,"lib/campaign-platform/import-data.ts"));
 const person=beforeIdentity.constituents[0];
 const fields=Object.fromEntries(IDENTITY_FIELDS.map(([k])=>[k,k==="state"?person.state:person.profile[k]??""]));
 const corrected=correctIdentity(beforeIdentity,person.cptid,JSON.stringify([person.recordKey,person.profile,person.state]),{...fields,first:"Manual reviewed identity"});
 await store.saveCampaign(owner,corrected);
 await store.saveCampaign(owner,{...beforeIdentity,name:"Ordinary stale save after identity correction"});
 const afterStale=await store.getCampaign(owner,ref.id);
 assert.equal(afterStale.constituents[0].profile.first,"Manual reviewed identity","stale remote ordinary save must preserve manual identity");
 assert.equal(afterStale.constituents[0].identityOverrides.first,"Manual reviewed identity");
 assert.equal(afterStale.constituents[0].identityHistory.length,1);
 assert.deepEqual(afterStale.gifts,beforeIdentity.gifts);
 const competing=correctIdentity(beforeIdentity,person.cptid,JSON.stringify([person.recordKey,person.profile,person.state]),{...fields,first:"Competing stale identity"});
 await assert.rejects(store.saveCampaign(owner,competing),e=>e.code==="conflict");
 assert.equal((await store.getCampaign(owner,ref.id)).constituents[0].profile.first,"Manual reviewed identity");
 await store.saveCampaign(owner,corrected); // exact correction replay, not another history append
 assert.equal((await store.getCampaign(owner,ref.id)).constituents[0].identityHistory.length,1);
 const fresh=await store.getCampaign(owner,ref.id),p=fresh.constituents[0];
 const freshFields=Object.fromEntries(IDENTITY_FIELDS.map(([k])=>[k,k==="state"?p.state:p.profile[k]??""]));
 const second=correctIdentity(fresh,p.cptid,JSON.stringify([p.recordKey,p.profile,p.state]),{...freshFields,first:"Second reviewed identity"});
 await store.saveCampaign(owner,second);
 // A much older form is not an idempotent replay if its target was never saved.
 // This exercises the public website POST, not just the injected store facade.
 session=owner;
 await status(campaigns.POST(req(competing,"campaigns")),409);
 assert.equal((await store.getCampaign(owner,ref.id)).constituents[0].profile.first,"Second reviewed identity");
 await store.saveCampaign(owner,corrected); // genuine historical replay
 assert.equal((await store.getCampaign(owner,ref.id)).constituents[0].profile.first,"Second reviewed identity");
 console.log("PASS actual website POST denies divergent shorter-history correction409; genuine older replay preserves current identity");
 // Two local edits may be coalesced into one debounced remote write. The first
 // newly added preimage must still bind the actual server state.
 const p2=second.constituents[0];
 const intermediate=correctIdentity(second,p2.cptid,JSON.stringify([p2.recordKey,p2.profile,p2.state]),{...freshFields,first:"Intermediate coalesced identity"});
 const p3=intermediate.constituents[0];
 const coalesced=correctIdentity(intermediate,p3.cptid,JSON.stringify([p3.recordKey,p3.profile,p3.state]),{...freshFields,first:"Final coalesced identity"});
 await store.saveCampaign(owner,coalesced);
 const finalIdentity=await store.getCampaign(owner,ref.id);
 assert.equal(finalIdentity.constituents[0].profile.first,"Final coalesced identity");
 assert.equal(finalIdentity.constituents[0].identityHistory.length,4);
 await store.saveCampaign(owner,coalesced);
 assert.equal((await store.getCampaign(owner,ref.id)).constituents[0].identityHistory.length,4);
 assert.deepEqual(finalIdentity.gifts,beforeIdentity.gifts);
 assert.deepEqual(finalIdentity.sourceImports,beforeIdentity.sourceImports);
 console.log("PASS actual sender/backend stale ordinary save retains manual identity overlay/history and original money");
 console.log("PASS actual sender/backend stale competing correction conflicts; sequential/coalesced corrections and replay retain exact history without duplicate append");
 const bulkRef={tenantId:owner.tenantId,id:"fictional-whole-file"};
 const bulkBody={...body,id:bulkRef.id,constituents:Array.from({length:3},(_,i)=>({...body.constituents[0],cptid:110001+i,recordKey:`bulk${i}`,profile:{first:`Fictional${i}`,last:"Example"}}))};
 session=owner;await status(campaigns.POST(req(bulkBody,"campaigns")),200);
 await status(screeningRoute.POST(req({op:"bulkPrepare",ref:bulkRef})),200);
 let bulk=await (await status(screeningRoute.POST(req({op:"bulkList",ref:bulkRef})),200)).json();
 assert.equal(bulk.runtimeActivated,false);assert.equal(bulk.batch.state,"paused");assert.equal(bulk.batch.quote.newProspects,3);assert.equal(bulk.usage.reserved,0);
 assert.doesNotMatch(JSON.stringify(bulk),/"token"|"hash"|"previousDs"|"input"/);
 for(const op of ["bulkNext","claim","finish","validate"])await status(screeningRoute.POST(req({op,ref:bulkRef})),400);
 await status(screeningRoute.POST(req({op:"bulkResume",ref:bulkRef})),503);
 session=viewer;await status(screeningRoute.POST(req({op:"bulkList",ref:bulkRef})),403);session=owner;
 let bulkSubmits=0;
 const runtime={enabled:true,allowPaidSubmission:true,provider:{submit:async()=>{bulkSubmits++;return null},readStored:async()=>{throw Error("No implicit recovery")}}};
 await new ScreeningCoordinator(store,runtime).execute(owner,bulkRef,{op:"bulkResume"});
 await new ScreeningCoordinator(store,runtime).tick(owner,bulkRef);
 await new ScreeningCoordinator(store,runtime).tick(owner,bulkRef);
 bulk=await (await status(screeningRoute.POST(req({op:"bulkList",ref:bulkRef})),200)).json();
 assert.equal(bulk.usage.accepted,2);assert.equal(bulk.usage.reserved,2);assert.equal(bulk.batch.progress["no-match"],2);
 await status(screeningRoute.POST(req({op:"bulkPause",ref:bulkRef})),200);
 await new ScreeningCoordinator(store,runtime).tick(owner,bulkRef);assert.equal(bulkSubmits,2);
 assert.deepEqual((await store.getCampaign(owner,bulkRef.id)).gifts,bulkBody.gifts);
 assert.deepEqual((await store.getCampaign(owner,bulkRef.id)).sourceImports,bulkBody.sourceImports);
 console.log("PASS actual public bulk facade -> EngageStore -> backend: provider-free paused plan/list, hidden internal tick/claim/finish, off resume503, viewer403, fresh-runner continuation, no-match accounting, pause and exact money/source preservation");
 console.log("PASS actual website sender + backend POST + backend memory: default-off503/no side effects, exact nested protocol, identity-bound durable claims, ambiguous no-resubmit/GET recovery, explicit staff review, viewer/outsider/revocation denial, source-money preservation, stale normal-save protection, reserved sidecars and token nonexposure. Fictional provider only; SQL engine and paid runtime not activated.");
})().catch(e=>{console.error(e);process.exitCode=1});
