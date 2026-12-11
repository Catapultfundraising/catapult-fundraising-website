// Offline only. Actual model/coordinator/transport/runner; fictional SQL is a
// separate engine receipt. No environment credential or provider is contacted.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
const original=Module._load;
Module._load=function(n,p,m){if(n==="server-only")return {};return original.call(this,n,p,m)};
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,resolveJsonModule:true}}).outputText,f);
const {MemoryStore}=require("../lib/campaign-platform/store.ts");
const {createScreeningExecution,sealScreeningActivation,readScreeningActivation,screeningRequestSet,screeningRunnerAuthorized,SCREENING_ORIGIN,SCREENING_BACKEND_ORIGIN}=require("../lib/campaign-platform/screening-runtime.server.ts");
const {screeningRunner}=require("../lib/campaign-platform/screening-runner.server.ts");
const {EngageStore}=require("../lib/campaign-platform/engage-store.ts");
const actor={email:"runner@example.invalid",tenantId:"fictional-runner"},ref={tenantId:actor.tenantId,id:"fictional-screening"};
const runtime={environment:"preview",branch:"campaign-platform-slice",release:"a".repeat(40),origin:SCREENING_ORIGIN,backendUrl:SCREENING_BACKEND_ORIGIN+"/api/campaign-platform",durable:true};
const secret="fictional-runner-only-token-32-characters";
const body=()=>({id:ref.id,name:"Fictional",goal:100000,createdAt:"",prospects:[],gifts:[],constituents:[0,1].map(i=>({cptid:100001+i,recordKey:"person"+i,name:"Fictional Person"+i,state:"NV",profile:{first:"Fictional",last:"Person"+i}})),edits:{},notes:{}});
const req=(text="",token=secret,url=SCREENING_ORIGIN+"/api/campaign-platform/screening-runner")=>new Request(url,{method:"POST",headers:{authorization:`Bearer ${token}`},...(text?{body:text}:{})});
let groups=0;const pass=s=>{groups++;console.log("PASS "+s)};
async function fixture(){
 const store=new MemoryStore();await store.createAccount(actor.email,"fictional-password",actor.tenantId);await store.saveCampaign(actor,body());
 await store.screening(actor,{op:"bulkPrepare",ref});
 const view=await store.screening(actor,{op:"bulkList",ref});
 let now=1700000000000,calls=[];
 const activation={kind:"launch-screening-runtime-v1",actor,ref,websiteRelease:runtime.release,backendRelease:"b".repeat(40),websiteOrigin:SCREENING_ORIGIN,backendOrigin:SCREENING_BACKEND_ORIGIN,
  issuedAt:now-100,expiresAt:now+60000,batchId:view.batch.id,...screeningRequestSet(view.batch.items.map(i=>i.requestId)),allowSearch:true,allowRead:false};
 let raw=sealScreeningActivation(activation);
 const options={raw:()=>raw,runtime:()=>runtime,now:()=>now,key:()=>"fictional-provider-key",pinnedStore:release=>{assert.equal(release,activation.backendRelease);return store},
  fetcher:async(url,init)=>{calls.push({url:new URL(url),init});return Response.json({status:200,individual:{DS_Rating:"A",EstimatedCapacity:"12345",RealEstate:[]}})}};
 const execution=()=>createScreeningExecution(store,options);
 return {store,activation,options,execution,calls,setRaw:v=>raw=v,setNow:v=>now=v,now:()=>now,view:()=>store.screening(actor,{op:"bulkList",ref})};
}
(async()=>{
 let keyReads=0;const inert={screening:async()=>{throw Error("No storage call expected")}};
 const off=createScreeningExecution(inert,{raw:()=>undefined,key:()=>{keyReads++;return "unused"}});
 assert.equal(off.activation,null);assert.equal(keyReads,0);
 await assert.rejects(off.coordinator.tick(actor,ref),e=>e.code==="unavailable");
 assert.equal(screeningRunnerAuthorized("Bearer "+secret,secret),true);
 for(const token of [undefined,"",secret.slice(1)])assert.equal(screeningRunnerAuthorized("Bearer "+secret,token),false);
 pass("absent package stays off without secret lookup, storage or provider activity; dedicated runner token required");
 const f=await fixture(),a=f.activation,raw=sealScreeningActivation(a);
 assert.equal(createScreeningExecution(f.store,{...f.options,key:()=>undefined}).activation,null);
 await assert.rejects(f.execution().coordinator.execute(actor,ref,{op:"recover",id:"a".repeat(20)}),e=>e.code==="unavailable");
 assert.equal((await f.view()).usage.reserved,0);
 assert.deepEqual(readScreeningActivation(raw,runtime,f.now()),a);
 for(const change of [{environment:"production"},{branch:"main"},{release:"c".repeat(40)},{origin:"https://foreign.invalid"},{backendUrl:"https://engage.catapultfr.com/api/campaign-platform"},{durable:false}])
  assert.equal(readScreeningActivation(raw,{...runtime,...change},f.now()),null);
 for(const change of [{requestCount:[2]},{websiteRelease:[a.websiteRelease]},{batchId:[a.batchId]},{allowSearch:"true"},{expiresAt:a.issuedAt},{expiresAt:a.issuedAt+3600001},{ref:{...ref,id:["fictional-screening"]}},{extra:1}])
  assert.throws(()=>sealScreeningActivation({...a,...change}));
 assert.equal(readScreeningActivation(raw+" ",runtime,f.now()),null);
 assert.equal(readScreeningActivation(raw,runtime,a.expiresAt),null);
 assert.deepEqual(screeningRequestSet(["a".repeat(20),"b".repeat(20)]),screeningRequestSet(["b".repeat(20),"a".repeat(20)]));
 assert.throws(()=>screeningRequestSet(["a".repeat(20),"a".repeat(20)]));
 pass("strict canonical package, scalar types, exact origins/branch/releases/durable store, finite window and complete inventory binding");
 let storeReads=0;const get=async()=>{storeReads++;return f.store};
 assert.equal((await screeningRunner(req("","wrong"),get,{secret:()=>secret})).status,401);assert.equal(storeReads,0);
 assert.equal((await screeningRunner(req('{"ref":"injection"}'),get,{secret:()=>secret})).status,400);
 assert.equal((await screeningRunner(req(" ",secret),get,{secret:()=>secret})).status,400);
 assert.equal((await screeningRunner(req("",secret,SCREENING_ORIGIN+"/api/campaign-platform/screening-runner?actor=x"),get,{secret:()=>secret})).status,400);
 assert.equal(storeReads,0);
 const disabled=await screeningRunner(req(),get,{secret:()=>secret,execution:s=>createScreeningExecution(s,{raw:()=>undefined})});
 assert.equal(disabled.status,503);assert.equal(f.calls.length,0);
 pass("runner rejects anonymous/foreign auth and all caller scope/body/query input; configured token alone cannot activate");
 await f.execution().coordinator.execute(actor,ref,{op:"bulkResume"});
 const runner=()=>screeningRunner(req(),async()=>f.store,{secret:()=>secret,execution:()=>f.execution()});
 assert.equal((await runner()).status,200);assert.equal(f.calls.length,1);
 assert.equal((await runner()).status,200);assert.equal(f.calls.length,2);
 assert.equal((await runner()).status,200);assert.equal(f.calls.length,2);
 assert.equal((await f.view()).usage.accepted,2);assert.equal((await f.view()).usage.reserved,2);
 for(const c of f.calls){assert.equal(c.url.origin,"https://data.donorlead.net");assert.equal(c.url.pathname,"/v2.1/");assert.equal(c.init.redirect,"manual");assert.equal(c.url.searchParams.get("key"),"fictional-provider-key")}
 assert.equal(new Set(f.calls.map(c=>c.url.searchParams.get("clientID"))).size,2);
 pass("fresh runner instances use actual durable coordinator and DonorSearch adapter; one unit per invocation, completion no-op, no repeat, manual redirects");
 const paused=await fixture();await paused.execution().coordinator.tick(actor,ref);assert.equal(paused.calls.length,0);
 await assert.rejects(paused.execution().coordinator.execute({...actor,email:"other@example.invalid"},ref,{op:"bulkResume"}),e=>e.code==="denied");
 await assert.rejects(paused.execution().coordinator.execute(actor,{...ref,id:"foreign"},{op:"bulkResume"}),e=>e.code==="denied");
 await paused.store.screening(actor,{op:"bulkPrepare",ref});
 await assert.rejects(paused.execution().coordinator.execute(actor,ref,{op:"bulkResume"}),e=>e.code==="conflict");
 assert.equal(paused.calls.length,0);
 const inventory=await fixture();inventory.setRaw(sealScreeningActivation({...inventory.activation,requestSetDigest:"f".repeat(64)}));
 await assert.rejects(inventory.execution().coordinator.execute(actor,ref,{op:"bulkResume"}),e=>e.code==="conflict");assert.equal(inventory.calls.length,0);
 pass("pause, wrong actor/campaign, refreshed plan and changed request inventory cannot dispatch");
 const late=await fixture();await late.execution().coordinator.execute(actor,ref,{op:"bulkResume"});
 late.options.pinnedStore=()=>({screening:async(s,c)=>{const result=await late.store.screening(s,c);if(c.op==="validate")late.setNow(late.activation.expiresAt);return result}});
 await assert.rejects(late.execution().coordinator.tick(actor,ref),e=>e.code==="unavailable");
 assert.equal(late.calls.length,0);let v=await late.view();assert.equal(v.usage.reserved,1);assert.equal(v.usage.pendingReconciliation,1);assert.equal(v.batch.state,"paused");
 pass("absolute approval expiry after awaited backend validation blocks wire and retains original reservation/paused reconciliation state");
 const changed=await fixture();await changed.execution().coordinator.execute(actor,ref,{op:"bulkResume"});
 changed.options.pinnedStore=()=>({screening:async(s,c)=>{const result=await changed.store.screening(s,c);if(c.op==="validate")changed.setRaw(sealScreeningActivation({...changed.activation,allowRead:true}));return result}});
 await assert.rejects(changed.execution().coordinator.tick(actor,ref));assert.equal(changed.calls.length,0);assert.equal((await changed.view()).usage.reserved,1);
 pass("package withdrawal/replacement while backend validation is pending blocks wire without refund or resend");
 const uncertain=await fixture();await uncertain.execution().coordinator.execute(actor,ref,{op:"bulkResume"});
 uncertain.options.fetcher=async()=>{uncertain.calls.push(1);throw Error("fictional provider uncertainty")};
 await assert.rejects(uncertain.execution().coordinator.tick(actor,ref));await uncertain.execution().coordinator.tick(actor,ref);
 assert.equal(uncertain.calls.length,1);assert.equal((await uncertain.view()).usage.reserved,1);assert.equal((await uncertain.view()).batch.state,"paused");
 pass("provider ambiguity pauses saved plan, preserves reserved place, and subsequent ticks never resubmit or auto-read");
 const overlap=await fixture();await overlap.execution().coordinator.execute(actor,ref,{op:"bulkResume"});
 let release,entered;const inside=new Promise(r=>entered=r),held=new Promise(r=>release=r);
 overlap.options.fetcher=async()=>{overlap.calls.push(1);entered();await held;return Response.json({status:200,individual:{EstimatedCapacity:0}})};
 const winner=overlap.execution().coordinator.tick(actor,ref);await inside;
 const loser=await overlap.execution().coordinator.tick(actor,ref);assert.equal(loser.state,"busy");
 assert.equal((await overlap.view()).batch.state,"running");release();await winner;assert.equal(overlap.calls.length,1);
 pass("overlapping scheduler tick returns busy without pausing winner or duplicating dispatch");
 const prewire=await fixture();await prewire.execution().coordinator.execute(actor,ref,{op:"bulkResume"});
 let preRelease,preEntered;const preInside=new Promise(r=>preEntered=r),preHeld=new Promise(r=>preRelease=r);
 prewire.options.pinnedStore=()=>({screening:async(s,c)=>{const result=await prewire.store.screening(s,c);if(c.op==="validate"){preEntered();await preHeld}return result}});
 const preWinner=prewire.execution().coordinator.tick(actor,ref);await preInside;
 const preLoser=await prewire.execution().coordinator.tick(actor,ref);assert.equal(preLoser.state,"busy");
 assert.equal((await prewire.view()).batch.state,"running");assert.equal(prewire.calls.length,0);
 preRelease();await preWinner;assert.equal(prewire.calls.length,1);
 pass("deferred pre-wire validation overlap also returns busy without mutating or pausing winning live claim");
 const receipt=await fixture();await receipt.execution().coordinator.execute(actor,ref,{op:"bulkResume"});
 receipt.options.fetcher=async()=>{receipt.calls.push(1);receipt.setNow(receipt.activation.expiresAt);return Response.json({status:200,individual:{EstimatedCapacity:0}})};
 await receipt.execution().coordinator.tick(actor,ref);
 assert.equal((await receipt.view()).usage.accepted,1);assert.equal((await receipt.view()).usage.reserved,1);
 await assert.rejects(receipt.execution().coordinator.tick(actor,ref),e=>e.code==="unavailable");assert.equal(receipt.calls.length,1);
 pass("expiry after actual fictional provider acceptance still permits original receipt persistence but never a subsequent search");
 const previousFetch=global.fetch,previousSecret=process.env.PORTAL_WRITE_SECRET,previousUrl=process.env.ENGAGE_CAMPAIGN_URL;
 let payload,init;global.fetch=async(u,i)=>{init=i;payload=JSON.parse(i.body);return Response.json({state:"paused"})};process.env.PORTAL_WRITE_SECRET="fictional-portal-only-secret";process.env.ENGAGE_CAMPAIGN_URL=runtime.backendUrl;
 try{await new EngageStore(a.backendRelease).screening(actor,{op:"bulkNext",ref});assert.deepEqual(Object.keys(payload).sort(),["action","actor","command","screeningRelease"]);assert.equal(payload.screeningRelease,a.backendRelease);assert.equal(init.redirect,"manual")}
 finally{global.fetch=previousFetch;if(previousSecret===undefined)delete process.env.PORTAL_WRITE_SECRET;else process.env.PORTAL_WRITE_SECRET=previousSecret;if(previousUrl===undefined)delete process.env.ENGAGE_CAMPAIGN_URL;else process.env.ENGAGE_CAMPAIGN_URL=previousUrl}
 pass("actual runtime sender includes backend release fence in composed HTTP envelope and refuses redirects");
 console.log(`PASS ${groups} focused runtime/runner groups; zero real provider requests.`);
})().catch(e=>{console.error(e);process.exitCode=1});
