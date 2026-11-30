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
const current=c=>S.currentSources(c,store);
const complete=async(_,ids)=>JSON.stringify({status:"grounded",paragraphs:[{text:"ZZTEST grounded mission paragraph.",factIds:[ids[0]]}],missing:[]});
const plan={operation:"documents",task:"answer",sourceKinds:["case"],meetingDates:null};
const answer=(c="jag",p=plan,fn=complete)=>answerDocuments(c,p,"Use our case for support",fn,store);
const fingerprint=()=>Array.from(data,([p,v])=>[p,S.digest(v.bytes),v.etag]);
const restore=saved=>{data.clear();for(const [p,v] of saved)data.set(p,{bytes:Buffer.from(v.bytes),etag:v.etag});};
const snapshot=()=>Array.from(data,([p,v])=>[p,{bytes:Buffer.from(v.bytes),etag:v.etag}]);
(async()=>{
 const sealedOriginal=snapshot(),originalFingerprint=fingerprint();
 const before=await answer();assert.match(before.answer,/expired/);
 console.log("BEFORE synthetic: 8-day sealed manifest; JAG case and shared meeting both expired; no receipt owner on base.");
 // Disabled and purpose-only auth before body/storage. Broad tokens not accepted.
 const noReads=reads.length;assert.equal((await post(observation())).status,403);assert.equal(reads.length,noReads);
 process.env.EMPLOYEE_CAT_REVALIDATION_ENABLED="1";
 for(const token of ["ZZTEST-PORTAL_WRITE_SECRET","ZZTEST-CRON_SECRET",""]){assert.equal((await post(observation(),token)).status,403);}
 process.env.VERCEL_ENV="preview";assert.equal((await post(observation())).status,403);process.env.VERCEL_ENV="production";
 // Actual request boundary: reject selectors, omitted/duplicate/wrong-chain observations.
 for(const mutate of [
  x=>x.unchanged=true,x=>x.url="https://fictional.test",x=>x.client="foreign",x=>x.observations.pop(),
  x=>x.observations[1].itemId=x.observations[0].itemId,x=>x.observations[0].metadata.text="ZZTEST forbidden content",
  x=>x.observedAt="2026-02-30T00:00:00.000Z",x=>x.observedAt="0000-01-01T00:00:00.000Z"
 ]){const x=observation();mutate(x);assert.equal((await post(x)).status,400);}
 for(const at of [iso(clock+1),iso(clock-120001)]){const x=observation();x.observedAt=at;assert.equal((await post(x)).status,409);}
 // Every leaf metadata comparison and each ancestor boundary fail to hold.
 for(const [field,bad] of [["eTag","changed"],["cTag","changed"],["size",1235],["lastModifiedDateTime","2026-01-02T00:00:00Z"],["quickXorHash","changed"],["driveId","foreign"],["parentId","foreign"],["deleted",true],["isFile",false],["eTag",null]]){
  const x=observation();x.observations[0].metadata[field]=bad;
  assert.equal(V.classifyObservation(binding("jag"),x).outcome,"review_hold",field);
 }
 for(let i=1;i<observation().observations.length;i++){
  for(const [field,bad] of [["driveId","foreign"],["isFolder",false],["deleted",true],...(i===1?[["parentId","foreign"]]:[])]){
   const x=observation();x.observations[i].metadata[field]=bad;assert.equal(V.classifyObservation(binding("jag"),x).outcome,"review_hold",`${i}/${field}`);
  }
 }
 for(const status of ["missing","denied","transient"]){const x=observation();x.observations[0]={...x.observations[0],status,metadata:null};assert.equal(V.classifyObservation(binding("jag"),x).outcome,status==="transient"?"transient":"review_hold");}
 // All-six unchanged receipt publication (not initial admission).
 let first;
 for(const c of D.DOC_CLIENTS){
  const x=observation(c);if(c==="jag")first=clone(x);
  const r=await post(x);assert.equal(r.status,200);assert.equal(r.body.outcome,"unchanged");
  const result=await answer(c);assert.match(result.answer,/ZZTEST grounded/);assert.equal(result.sources[0].checkedAt,x.observedAt);
  if(c==="imas")assert.match(result.sources[0].title,/pages 8, 10, 11, 20 only/);
 }
 assert.deepEqual(fingerprint().filter(([p])=>p.startsWith("employee-cat-sources/")),originalFingerprint,"all preexisting identities, counts, bytes and ETags unchanged");
 assert.ok(writes.every(p=>p.startsWith(V.VERIFICATION_PREFIX+"/")));
 assert.equal((await post(first)).body.replayed,true);
 const conflicting=clone(first);conflicting.observations[0].metadata.size++;
 const duplicateState=fingerprint();assert.equal((await post(conflicting)).status,409);assert.deepEqual(fingerprint(),duplicateState);
 // JAG source clocks are separate, and required mixed-source requests fail.
 const caseOnly=await answer(),both=await answer("jag",{...plan,sourceKinds:["case","meeting"]});
 assert.match(caseOnly.answer,/ZZTEST grounded/);assert.match(both.answer,/meeting source verification is expired/);
 const jagCurrent=await current("jag"),meeting=fixtures.jag.manifest.sources[1],mv=await V.verificationForSource("jag",jagCurrent,meeting,store);
 assert.equal(mv.checkedAt,baseAt);assert.equal(mv.status,"original");
 console.log("AFTER synthetic: 6/6 unchanged cases usable at per-source observation time; JAG shared meeting remains expired; combined case+meeting refused; IMAS pages 8/10/11/20 scope retained.");
 const baseline=snapshot(),baselineClock=clock;
 // Through the actual ingress/read path, not classification alone.
 for(const mutate of [
  z=>z.observations[0].metadata.cTag="ZZTEST changed",
  z=>z.observations[1].metadata.parentId="ZZTEST_FOREIGN_ROOT",
  z=>z.observations[0].metadata.deleted=true,
  z=>Object.assign(z.observations[0],{status:"missing",metadata:null}),
  z=>Object.assign(z.observations[0],{status:"denied",metadata:null}),
  z=>z.observations[0].metadata.quickXorHash=null
 ]){
  restore(baseline);clock=baselineClock+1;const z=observation();mutate(z);
  const result=await post(z);assert.equal(result.body.outcome,"review_hold");
  assert.equal(result.body.checkedAt,iso(baselineClock));assert.match((await answer()).answer,/review hold/);
 }
 restore(baseline);clock=baselineClock;
 // Exact strict > boundaries, plus expiry during generation/response fence.
 for(const [age,expired,warn] of [[DAY,false,false],[DAY+1,false,true],[7*DAY,false,true],[7*DAY+1,true,true]]){
  clock=baselineClock+age;const r=await answer();assert.equal(/expired/.test(r.answer),expired);
  if(!expired)assert.equal(/more than24 hours old/.test(r.answer),warn);
 }
 clock=baselineClock+7*DAY;
 let r=await answer("jag",plan,async(s,ids)=>{clock++;return complete(s,ids);});assert.match(r.answer,/discarded/);
 clock=baselineClock;r=await answer();clock=baselineClock+7*DAY+1;assert.equal(await r.sourceFence(),false);clock=baselineClock;
 // Transient failures retain last real success, surface failure, never clear holds.
 clock++;let x=observation();x.observations[0]={...x.observations[0],status:"transient",metadata:null};
 r=await post(x);assert.equal(r.body.outcome,"transient");assert.equal(r.body.checkedAt,iso(baselineClock));
 for(const [p,v] of baseline)if(!p.endsWith("/current.json")){
  const after=data.get(p);assert.ok(after);assert.equal(after.etag,v.etag);assert.deepEqual(after.bytes,v.bytes);
 }
 assert.equal(data.size,baseline.length+1,"append exactly one new receipt, no missing/duplicate old identity");
 assert.match((await answer()).answer,/latest check failed temporarily/);
 const oldTime=clone(x);oldTime.runId=observation().runId;assert.equal((await post(oldTime)).status,409);
 clock++;x=observation();x.observations[0].metadata.eTag="ZZTEST changed";
 assert.equal((await post(x)).body.outcome,"review_hold");assert.match((await answer()).answer,/review hold/);
 clock++;assert.equal((await post(observation())).body.held,true,"hold sticky even when original metadata returns");
 delete process.env.EMPLOYEE_CAT_REVALIDATION_ENABLED;assert.match((await answer()).answer,/review hold/,"disabling ingress does not hide known holds");process.env.EMPLOYEE_CAT_REVALIDATION_ENABLED="1";
 // Reference refresh during completion or immediately after answer invalidates draft.
 restore(baseline);clock=baselineClock;
 r=await answer("jag",plan,async(s,ids)=>{clock++;assert.equal((await post(observation())).status,200);return complete(s,ids);});assert.match(r.answer,/discarded/);
 restore(baseline);clock=baselineClock;r=await answer();clock++;await post(observation());assert.equal(await r.sourceFence(),false);
 // Corrupt or cross-client latest receipt/head is never freshness.
 for(const mutate of [
  z=>z.binding=clone(binding("csnf")),z=>z.binding.generation="00000000-0000-4000-8000-000000000000",
  z=>z.binding.payloadSha256="0".repeat(64),z=>z.allowlistSha256="0".repeat(64),z=>z.observedAt=iso(clock+1000),
  z=>z.acceptedAt="2026-02-30T00:00:00.000Z",
  z=>{z.observedAt=iso(clock-1);z.lastSuccessAt=z.observedAt;},
  z=>z.signature="0".repeat(64)
 ]){
  restore(baseline);clock=baselineClock;
  const b=binding("jag"),head=JSON.parse(data.get(V.headPath(b)).bytes),p=V.receiptPath(b,head.runId),z=JSON.parse(data.get(p).bytes);
  mutate(z);put(p,z);put(V.headPath(b),{...head,sha256:S.digest(enc(z))});
  assert.equal((await answer()).limited,true);
 }
 restore(baseline);delete process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY;
 assert.equal((await answer()).limited,true,"missing signing capability fails closed, never unsigned fallback");
 process.env.EMPLOYEE_CAT_REVALIDATION_CAPABILITY="ZZTEST-purpose-only-capability-000000000";
 // Corrupt corpus seal or payload still fails even with an unchanged receipt.
 restore(baseline);put(A.productionSealPath(activation),{bad:true});assert.match((await answer()).answer,/no own-client/);
 restore(baseline);put(S.sourcePath("jag",fixtures.jag.manifest.generation,"jag-case"),{bad:true});assert.equal((await answer()).limited,true);
 const writesBefore=writes.length;clock++;assert.equal((await post(observation())).status,409);assert.equal(writes.length,writesBefore,"bad payload cannot get renewal receipt");
 // CAS race cannot replace a concurrent head. Ambiguous receipt write leaves
 // no falsely published success; ambiguous head write never triggers retries.
 restore(baseline);clock=baselineClock+1;x=observation();let calls=0;
 writeHook=async p=>{if(p===V.receiptPath(binding("jag"),x.runId))put(V.headPath(binding("jag")),{runId:"60000000-0000-4000-8000-000000000001",sha256:"0".repeat(64)});};
 assert.equal((await post(x)).status,409);writeHook=null;assert.equal(JSON.parse(data.get(V.headPath(binding("jag"))).bytes).runId,"60000000-0000-4000-8000-000000000001");
 // Orphan receipt: identical retry must be refused, not automatically adopted.
 restore(baseline);clock++;x=observation();const hp=V.headPath(binding("jag")),oldHead=data.get(hp);
 writeHook=async p=>{if(p===hp){calls++;throw Error("ZZTEST ambiguous");}};
 assert.equal((await post(x)).status,409);assert.equal(calls,1);assert.equal(data.get(hp),oldHead);
 writeHook=null;assert.equal((await post(x)).status,409);
 // Full append-only preservation includes every original row even after failures.
 assert.deepEqual(fingerprint().filter(([p])=>p.startsWith("employee-cat-sources/")),originalFingerprint);
 restore(sealedOriginal);
 console.log("PASS revalidation: purpose-only auth/disabled gates; fixed inventory + seal/source/payload bindings; all metadata/ancestor/missing/deleted/denied holds; transient no renewal; sticky known change; immutable receipts then strong-ETag CAS; replay conflict/orphan refusal; per-source JAG clocks; exact 24h/7d; in-flight/final source fences; unchanged all original corpus rows. No provider/network/real writes.");
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>Date.now=realNow);
