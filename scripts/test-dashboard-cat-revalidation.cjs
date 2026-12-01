// Entirely fictional original bytes, snapshots, Graph observations and store.
// No SDK/network/configuration/corpus mutations outside this in-memory fixture.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,f);
const original=Module._load;let inventory;
Module._load=function(n,p,i){
 if(n==="server-only"||n==="@vercel/blob")return {};
 if(n==="./weekly-source-inventory.json")return inventory;
 return original.call(this,n.startsWith("@/")?path.join(process.cwd(),n.slice(2)):n,p,i);
};
const D=require("../lib/dashboard-cat/documents.ts"),S=require("../lib/dashboard-cat/documents-store.server.ts"),A=require("../lib/dashboard-cat/production-documents.server.ts");
const {NextRequest}=require("next/server");
const statusProof=[];
const realNow=Date.now;let clock=Date.parse("2026-12-08T06:00:00.000Z");Date.now=()=>clock;
const DAY=86400000,enc=x=>Buffer.from(JSON.stringify(x)),iso=n=>new Date(n).toISOString(),clone=x=>JSON.parse(JSON.stringify(x));
const baseAt=iso(clock-8*DAY),data=new Map(),writes=[],reads=[];let serial=0,writeHook=null;
const store={
 read:async p=>{reads.push(p);return data.get(p)??null;},
 write:async(p,b,expected)=>{
  if(writeHook)await writeHook(p,b);
  const old=data.get(p);if(old?old.etag!==expected:expected!==null)throw Error("CAS");
  data.set(p,{bytes:Buffer.from(b),etag:`"strong-${++serial}"`});writes.push(p);
 }
};
const put=(p,x)=>data.set(p,{bytes:enc(x),etag:`"seed-${++serial}"`});
const activation={activationId:"90000000-0000-4000-8000-000000000001",windowStart:iso(clock-8*DAY-60000),windowEnd:iso(clock-8*DAY+60000),clients:{}};
const fixtures={};
process.env.VERCEL_ENV="production";process.env.EMPLOYEE_CAT_DOCUMENTS_PRODUCTION_ENABLED="1";
process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY="ZZTEST-purpose-only-capability-000000000";
for(const [i,c] of D.DOC_CLIENTS.entries()){
 const generation=`80000000-0000-4000-8000-${String(i+1).padStart(12,"0")}`;
 const sourceId=c+"-case",snapshot={client:c,generation,sourceId,chunks:[{id:"p1",locator:"ZZTEST paragraph1",text:`ZZTEST ${c} mission evidence.`}]};
 const source={id:sourceId,kind:"case",title:c==="imas"?"ZZTEST IMAS reviewed OCR excerpts — pages 8, 10, 11, 20 only":`ZZTEST ${c} case`,documentDate:"2026-01-01",label:"working",preferred:true,sourceSha256:S.digest("ZZTEST original "+c),payloadSha256:S.digest(enc(snapshot)),version:"ZZTEST v1",
 identity:{origin:"sharepoint",driveId:D.SOURCE_DRIVE,itemId:"ZZTEST_"+c,ancestry:["ZZTEST_FOLDER_"+c,D.SOURCE_ROOTS[c]],modifiedAt:"2026-01-01T00:00:00.000Z"}};
 const manifest={client:c,generation,verifiedAt:baseAt,warnings:[],sources:[source]};
 put(S.sourcePath(c,generation,sourceId),snapshot);
 if(c==="jag"){
  const meeting={client:c,generation,sourceId:"jag-meeting",chunks:[{id:"m1",locator:"ZZTEST shared summary",text:"ZZTEST historical shared summary only; no transcript or private notes."}]};
  manifest.sources.push({...source,id:"jag-meeting",kind:"meeting",title:"ZZTEST historical shared meeting",label:"reviewed_note",preferred:false,payloadSha256:S.digest(enc(meeting)),
   identity:{origin:"granola",account:"granola",noteId:"ZZTEST_NOTE",eventId:"ZZTEST_EVENT",reviewedClient:c,modifiedAt:baseAt}});
  put(S.sourcePath(c,generation,"jag-meeting"),meeting);
 }
 const manifestSha256=S.digest(enc(manifest));activation.clients[c]={generation,manifestSha256};
 put(S.manifestPath(c,generation),manifest);put(S.pointerPath(c),{client:c,generation,manifestSha256});
 fixtures[c]={source,snapshot,manifest};
}
process.env.EMPLOYEE_CAT_DOCUMENTS_PRODUCTION_ACTIVATION=JSON.stringify(activation);
put(A.productionSealPath(activation),{activationId:activation.activationId,allowlistSha256:A.productionAllowlistDigest(activation),sealedAt:baseAt});
inventory={schema:"employee-cat-reviewed-sharepoint/v1",activationId:activation.activationId,allowlistSha256:A.productionAllowlistDigest(activation),
 sources:D.DOC_CLIENTS.map(c=>{
  const {source:s,manifest:m}=fixtures[c];
  return {client:c,generation:m.generation,manifestSha256:activation.clients[c].manifestSha256,sourceId:s.id,sourceBindingSha256:S.digest(JSON.stringify(s)),
   sourceSha256:s.sourceSha256,payloadSha256:s.payloadSha256,version:s.version,identity:s.identity,
   baseline:{eTag:'"ZZTEST-etag"',cTag:'"ZZTEST-ctag"',size:1234,lastModifiedDateTime:"2026-01-01T00:00:00Z",quickXorHash:"ZZTEST_quickXor"}};
 })};
if(process.argv.includes("--base-proof")){
 const {answerDocuments}=require("../lib/dashboard-cat/documents-answer.server.ts");
 (async()=>{
  const plan={operation:"documents",task:"answer",sourceKinds:["case"],meetingDates:null};
  const noCompletion=async()=>{throw Error("expired source must not call provider");};
  const one=await answerDocuments("jag",plan,"Use our case",noCompletion,store);
  const both=await answerDocuments("jag",{...plan,sourceKinds:["case","meeting"]},"Use case and shared meeting",noCompletion,store);
  assert.match(one.answer,/expired/);assert.match(both.answer,/expired/);
  console.log("BASE actual answer owner: 8-day JAG case expired; case+meeting expired. No renewal capability exists; unchanged observations cannot advance immutable manifest time.");
 })().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>Date.now=realNow);
 return;
}
const V=require("../lib/dashboard-cat/source-revalidation.server.ts"),{sourceRevalidationRoute}=require("../lib/dashboard-cat/source-revalidation-route.server.ts"),{answerDocuments}=require("../lib/dashboard-cat/documents-answer.server.ts");
const route=sourceRevalidationRoute(store),binding=c=>V.bindings.find(b=>b.client===c);
let runs=0;
function observation(c="jag"){
 const b=binding(c),ids=[b.identity.itemId,...b.identity.ancestry];
 return {client:c,runId:`70000000-0000-4000-8000-${String(++runs).padStart(12,"0")}`,observedAt:iso(clock),
  observations:ids.map((id,i)=>({itemId:id,status:"ok",metadata:{id,driveId:b.identity.driveId,parentId:ids[i+1]??"ZZTEST_ABOVE_ROOT",deleted:false,isFile:i===0,isFolder:i!==0,
   eTag:b.baseline.eTag,cTag:b.baseline.cTag,size:b.baseline.size,lastModifiedDateTime:b.baseline.lastModifiedDateTime,quickXorHash:b.baseline.quickXorHash}}))};
}
const request=(x,token=process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY)=>new NextRequest("https://fictional.test/api/employee-cat-source-revalidation",{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${token}`},body:JSON.stringify(x)});
async function post(x,token){const r=await route.POST(request(x,token));return {status:r.status,body:await r.json()};}
async function status(c="jag",runId=null,token=process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY){
 const r=await route.GET(new NextRequest(`https://fictional.test/api/employee-cat-source-revalidation?client=${c}${runId?"&runId="+runId:""}`,{headers:{authorization:`Bearer ${token}`}}));
 return {status:r.status,body:await r.json()};
}
async function begin(x){
 const result=await post({action:"beginCheck",client:x.client,runId:x.runId});
 if(result.status===200)statusProof.push({inventory,request:clone(x),status:result.body,begin:true});
 return result;
}
async function renew(x){const start=await begin(x);assert.equal(start.status,200);clock++;x.observedAt=iso(clock);return post(x);}
const current=c=>S.currentSources(c,store);
const complete=async(_,ids)=>JSON.stringify({status:"grounded",paragraphs:[{text:"ZZTEST grounded mission paragraph.",factIds:[ids[0]]}],missing:[]});
const plan={operation:"documents",task:"answer",sourceKinds:["case"],meetingDates:null};
const answer=(c="jag",p=plan,fn=complete)=>answerDocuments(c,p,"Use our case for support",fn,store);
const fingerprint=()=>Array.from(data,([p,v])=>[p,S.digest(v.bytes),v.etag]);
const snapshot=()=>Array.from(data,([p,v])=>[p,{bytes:Buffer.from(v.bytes),etag:v.etag}]);
const restore=saved=>{data.clear();for(const [p,v] of saved)data.set(p,{bytes:Buffer.from(v.bytes),etag:v.etag});};
async function unavailable(){const r=await answer();assert.ok(/needs review|could not be verified|unavailable/.test(r.answer));assert.doesNotMatch(r.answer,/ZZTEST grounded/);assert.ok(!r.answer.includes(fixtures.jag.source.title),"held-source title remains internal");}
(async()=>{
 const originals=snapshot(),originalRows=fingerprint();
 assert.match((await answer()).answer,/expired/);
 const count=reads.length;assert.equal((await begin(observation())).status,403);assert.equal(reads.length,count);
 assert.equal((await status("foreign",null,"ZZTEST-broad-secret")).status,403);assert.equal(reads.length,count);
 assert.equal((await status()).body.canBegin,true,"off/default with no renewal state retains original path");
 process.env.EMPLOYEE_CAT_REVALIDATION_ENABLED="1";
 for(const bad of [{action:"beginCheck",client:"foreign",runId:observation().runId},{action:"beginCheck",client:"jag",runId:"bad"},{action:"beginCheck",client:"jag",runId:observation().runId,path:"forbidden"}]){
  const n=reads.length;assert.equal((await post(bad)).status,400);assert.equal(reads.length,n);
 }
 process.env.VERCEL_ENV="preview";assert.equal((await begin(observation())).status,403);assert.equal((await status()).status,403);process.env.VERCEL_ENV="production";
 for(const q of ["","?client=foreign","?client=jag&client=csnf","?client=jag&path=x","?client=jag&runId=bad"]){
  const n=reads.length;const r=await route.GET(new NextRequest("https://fictional.test/api/employee-cat-source-revalidation"+q,{headers:{authorization:`Bearer ${process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY}`}}));
  assert.equal(r.status,400);assert.equal(reads.length,n);
 }
 assert.equal((await post(observation())).status,409,"observation without app-authoritative begin is never accepted");
 // First begin failure: no observation is authorized. Committed ever-marker
 // plus missing check state is deliberately blocked, not original fallback.
 let x=observation();
 writeHook=async p=>{if(p===V.startedPath(binding("jag")))throw Error("ZZTEST initial begin write failed");};
 assert.equal((await begin(x)).status,409);writeHook=null;assert.equal((await status()).body.canBegin,true);
 writeHook=async p=>{if(p===V.checkPath(binding("jag")))throw Error("ZZTEST pending write failed");};
 assert.equal((await begin(x)).status,409);writeHook=null;await unavailable();
 assert.equal((await status("jag",x.runId)).body.canBegin,false);
 restore(originals);
 writeHook=async(p,b)=>{
  if(p===V.checkPath(binding("jag"))){data.set(p,{bytes:Buffer.from(b),etag:'"ZZTEST-committed-pending"'});throw Error("ZZTEST begin committed, response lost");}
 };
 assert.equal((await begin(observation())).status,409);writeHook=null;await unavailable();
 assert.equal((await status()).body.check.phase,"pending");
 restore(originals);
 // Happy path: app pending confirmation precedes each source observation.
 let first;
 for(const c of D.DOC_CLIENTS){
  x=observation(c);const start=await begin(x);assert.equal(start.status,200);
  assert.equal(start.body.check.phase,"pending");assert.equal(start.body.check.runId,x.runId);assert.equal(start.body.availabilityBlocked,true);
  if(c==="jag")await unavailable();
  assert.equal((await begin(observation(c))).status,409,"competing run cannot begin before old pending completes");
  clock++;x.observedAt=iso(clock);
  const done=await post(x);assert.equal(done.status,200);assert.equal(done.body.outcome,"unchanged");
  const inspected=await status(c,x.runId);assert.equal(inspected.body.check.phase,"completed");assert.equal(inspected.body.canBegin,true);assert.equal(inspected.body.published,true);
  statusProof.push({inventory,request:clone(x),status:inspected.body,begin:false});
  const result=await answer(c);assert.ok(result.answer.startsWith("ZZTEST grounded mission paragraph."));
  assert.equal(result.sources[0].checkedAt,x.observedAt);assert.doesNotMatch(result.answer,/\brevalidation\b|\bingress\b|\badmitted\b|snapshot scope/i);
  assert.ok(result.answer.split("\n\n").at(-1).split("\n").length<=2);
  if(c==="imas")assert.match(result.sources[0].title,/pages 8, 10, 11, 20 only/);
  if(c==="jag")first=clone(x);
 }
 assert.deepEqual(fingerprint().filter(([p])=>p.startsWith("employee-cat-sources/")),originalRows);
 assert.ok(writes.every(p=>p.startsWith(V.VERIFICATION_PREFIX+"/")));
 assert.equal((await post(first)).body.replayed,true);
 const conflict=clone(first);conflict.observations[0].metadata.size++;assert.equal((await post(conflict)).status,409);
 assert.match((await answer("jag",{...plan,sourceKinds:["case","meeting"]})).answer,/meeting source check has expired/);
 const baseline=snapshot(),baseClock=clock,jagCheck=Date.parse(first.observedAt);
 // Exact expiry boundaries remain enforced; check age stays internal through return.
 for(const [age,expired] of [[DAY,false],[DAY+1,false],[7*DAY,false],[7*DAY+1,true]]){
  clock=jagCheck+age;const r=await answer();assert.equal(/expired/.test(r.answer),expired);if(!expired){assert.equal(r.answer,"ZZTEST grounded mission paragraph.");assert.equal(r.sources[0].checkedAt,first.observedAt);}assert.doesNotMatch(r.answer,/more than 24 hours ago|last checked \d{4}/);
 }
 clock=baseClock;let r=await answer();clock=jagCheck+7*DAY+1;assert.equal(await r.sourceFence(),false);
 clock=jagCheck+7*DAY;
 r=await answer("jag",plan,async(s,ids)=>{clock++;return complete(s,ids);});assert.match(r.answer,/discarded/,"expiry during drafting discards output");
 restore(baseline);clock=baseClock+1;
 r=await answer("jag",plan,async(s,ids)=>{assert.equal((await begin(observation())).status,200);return complete(s,ids);});
 assert.match(r.answer,/discarded/,"pending begin during drafting discards output");
 restore(baseline);clock=baseClock+1;x=observation();r=await answer();
 assert.equal((await begin(x)).status,200);assert.equal(await r.sourceFence(),false,"begin invalidates answer before Graph starts");await unavailable();
 delete process.env.EMPLOYEE_CAT_REVALIDATION_ENABLED;await unavailable();assert.equal((await status("jag",x.runId)).body.check.phase,"pending");process.env.EMPLOYEE_CAT_REVALIDATION_ENABLED="1";
 // Every mismatch refuses; actual completing/check state stays unavailable.
 for(const mutate of [
  z=>z.observations[0].metadata.eTag="changed",z=>z.observations[0].metadata.cTag="changed",z=>z.observations[0].metadata.size++,
  z=>z.observations[0].metadata.lastModifiedDateTime="2026-01-02T00:00:00Z",z=>z.observations[0].metadata.quickXorHash="changed",
  z=>z.observations[1].metadata.parentId="foreign",z=>z.observations[0].metadata.driveId="foreign",
  z=>z.observations[0].metadata.deleted=true,z=>z.observations[2].metadata.isFolder=false,
  z=>Object.assign(z.observations[0],{status:"missing",metadata:null}),z=>Object.assign(z.observations[0],{status:"denied",metadata:null}),
  z=>z.observations[0].metadata.quickXorHash=null,z=>Object.assign(z.observations[0],{status:"transient",metadata:null})
 ]){
  restore(baseline);clock=baseClock+1;x=observation();mutate(x);const done=await renew(x);
  assert.equal(done.status,200);assert.equal(done.body.held,true);assert.equal(done.body.checkedAt,first.observedAt);
  await unavailable();assert.equal((await begin(observation())).status,409);
  const inspected=await status("jag",x.runId);assert.equal(inspected.body.check.phase,"blocked");assert.equal(inspected.body.canBegin,false);
 }
 // The originally missed first hold-marker write fails BEFORE commit. Old
 // signed success still exists, but authoritative completing blocks reads and
 // signed reconciliation cannot authorize a new run.
 restore(baseline);clock=baseClock+1;x=observation();assert.equal((await begin(x)).status,200);clock++;x.observedAt=iso(clock);x.observations[0].metadata.eTag="changed";
 writeHook=async p=>{if(p===V.holdPath(binding("jag")))throw Error("ZZTEST first hold marker write failed");};
 assert.equal((await post(x)).status,409);writeHook=null;
 assert.equal(data.has(V.holdPath(binding("jag"))),false);await unavailable();
 let inspected=await status("jag",x.runId);assert.equal(inspected.body.target,null);assert.equal(inspected.body.check.phase,"completing");assert.equal(inspected.body.canBegin,false);
 statusProof.push({inventory,request:clone(x),status:inspected.body,begin:false});
 assert.equal((await begin(observation())).status,409);
 // Each publication boundary fails closed, including completed-state CAS
 // AFTER an actual valid unchanged current head has already been published.
 for(const failure of ["receipt","head","complete"]){
  restore(baseline);clock=baseClock+1;x=observation();assert.equal((await begin(x)).status,200);clock++;x.observedAt=iso(clock);
  writeHook=async(p,b)=>{
   if(failure==="receipt"&&p===V.receiptPath(binding("jag"),x.runId)||
      failure==="head"&&p===V.headPath(binding("jag"))||
      failure==="complete"&&p===V.checkPath(binding("jag"))&&JSON.parse(b).phase==="completed")throw Error("ZZTEST publication boundary");
  };
  assert.equal((await post(x)).status,409);writeHook=null;await unavailable();
  inspected=await status("jag",x.runId);assert.equal(inspected.body.canBegin,false);assert.equal(inspected.body.check.phase,"completing");
  if(failure==="complete")assert.equal(inspected.body.published,true,"valid unchanged head does NOT bypass pending/completing");
  statusProof.push({inventory,request:clone(x),status:inspected.body,begin:false});
  assert.equal((await begin(observation())).status,409);assert.equal((await post(x)).status,409,"no automatic completion replay");
 }
 // Simultaneous different begin actions: exactly one pending CAS wins. The
 // losing run never receives authorization to observe Graph.
 restore(baseline);clock=baseClock+1;const one=observation(),two=observation();let pause,resume;
 const paused=new Promise(resolve=>pause=resolve),released=new Promise(resolve=>resume=resolve);
 writeHook=async(p,b)=>{if(p===V.checkPath(binding("jag"))&&JSON.parse(b).runId===one.runId){pause();await released;}};
 const losing=begin(one);await paused;assert.equal((await begin(two)).status,200);resume();assert.equal((await losing).status,409);writeHook=null;
 assert.equal((await status()).body.check.runId,two.runId);await unavailable();
 // Completed state must bind the ACTUAL current head+receipt on every read.
 restore(baseline);clock=baseClock+1;const oldCheck=data.get(V.checkPath(binding("jag")));
 x=observation();assert.equal((await renew(x)).status,200);
 for(const [p,v] of baseline)if(p.includes("/receipts/")){
  const actual=data.get(p);assert.ok(actual);assert.equal(actual.etag,v.etag);assert.deepEqual(actual.bytes,v.bytes);
 }
 assert.equal(data.size,baseline.length+1,"one new immutable receipt; all prior receipt identities remain");
 data.set(V.checkPath(binding("jag")),oldCheck);assert.equal((await answer()).limited,true,"valid old completed state + valid new head is rejected");
 for(const path of [V.checkPath(binding("jag")),V.startedPath(binding("jag"))]){
  restore(baseline);data.delete(path);await unavailable();
 }
 restore(baseline);put(V.checkPath(binding("jag")),{bad:true});assert.equal((await answer()).limited,true);
 restore(baseline);const hp=V.headPath(binding("jag")),head=JSON.parse(data.get(hp).bytes),rp=V.receiptPath(binding("jag"),head.runId),forged=JSON.parse(data.get(rp).bytes);
 forged.lastSuccessAt=iso(baseClock);put(rp,forged);put(hp,{...head,sha256:S.digest(enc(forged))});assert.equal((await answer()).limited,true);
 restore(baseline);put(A.productionSealPath(activation),{bad:true});assert.match((await answer()).answer,/no own-client/);
 restore(baseline);put(S.sourcePath("jag",fixtures.jag.manifest.generation,"jag-case"),{bad:true});assert.equal((await answer()).limited,true);
 restore(baseline);assert.deepEqual(fingerprint().filter(([p])=>p.startsWith("employee-cat-sources/")),originalRows);
 if(process.env.CAT_REVALIDATION_STATUS_PROOF)fs.writeFileSync(process.env.CAT_REVALIDATION_STATUS_PROOF,JSON.stringify(statusProof));
 console.log("PASS pending contract: app-authoritative signed pending BEFORE Graph; one-run begin CAS; original default preserved; first hold-marker failure and all publication failures stay blocked; completed read binds actual head+receipt; safe pause retains guards; exact 24h/7d, JAG and IMAS scope preserved. No network/provider/corpus writes.");
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>Date.now=realNow);
