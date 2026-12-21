// Fictional, offline actual-owner composition. No archive text or external IO.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
const original=Module._load;let selected, blobCalls=0, blobImpl, dataReads=0;
Module._load=function(name,parent,isMain){
  if(name==="server-only")return {};
  if(name==="@vercel/blob")return {get:async(...args)=>{blobCalls++;return blobImpl(...args)}};
  if(name==="@/lib/portal-v2/dashboard-export.server")return {readCurrentDashboardExportView:async()=>{dataReads++;throw Error("Unexpected client data read")}};
  if(name==="./shared-advice.server"&&parent.filename.endsWith("service.server.ts"))return {retrieveSharedAdvice:async q=>selected(q)};
  return original.call(this,name.startsWith("@/")?path.join(process.cwd(),name.slice(2)):name,parent,isMain);
};
global.fetch=async()=>{throw Error("Unexpected network")};
const {knowledgeHash:h,bytesHash,createKnowledgePolicy}=require("../lib/shared-advice/approved-knowledge.ts");
const {employeeAdvicePolicy:p,EMPLOYEE_ADVICE_CONTRACT:c}=require("../lib/dashboard-cat/shared-advice.ts");
const {retrieveSharedAdvice:held}=require("../lib/dashboard-cat/shared-advice.server.ts");
const {privateAdviceReader}=require("../lib/shared-advice/private-reader.server.ts");
const {buildAssistantPrompt}=require("../lib/dashboard-cat/knowledge.server.ts");
const {answerDashboardQuestion}=require("../lib/dashboard-cat/service.server.ts");
const {dashboardAssistantRoute}=require("../lib/dashboard-cat/route.server.ts");
const {NextRequest}=require("next/server");
const {PORTAL_V2_CLIENTS}=require("../lib/portal-v2/clients.ts");
const now=1_800_000_000_000,release="a".repeat(40),enc=x=>new TextEncoder().encode(JSON.stringify(x));
const clone=x=>JSON.parse(JSON.stringify(x)),tests=[];
const test=(name,fn)=>tests.push([name,fn]);
const passages=Array.from({length:6},(_,i)=>{
  const text=`Fictional quasar${i} stewardship advice: agree next steps and thank supporters.`;
  return {id:h(`passage${i}`),source:h(`source${i}`),sourceVersion:h(`version${i}`),title:`quasar${i} stewardship`,category:"Fictional advice",text,textHash:h(text)};
});
const review={kind:c.reviewKind,artifactKind:"passages",policy:c.policy,audience:c.audience,candidateHash:h(passages),sourceVersions:passages.map(x=>x.sourceVersion),approved:true,redactionsResolved:true,revoked:false,expiresAt:now+10000};
const artifact=p.publishPassages(passages,review,now),bytes=enc(artifact);
const body={kind:c.manifestKind,policy:c.policy,audience:c.audience,issuedAt:now-1,expiresAt:now+20000,releases:[release],artifacts:[{hash:bytesHash(bytes),bytes:bytes.length,count:6}],revokedSources:[]};
const manifest=(overrides={})=>{const b={...clone(body),...overrides};return {...b,revision:h(b)}};
let active=manifest(),reads=[],clock=now,artifactBytes=bytes;
const reader=async(name,max)=>{reads.push([name,max]);return name===c.prefix+"active.json"?enc(active):artifactBytes};
let retrieve=p.createApprovedKnowledge(reader,release,()=>clock);
function reset(){active=manifest();reads=[];clock=now;artifactBytes=bytes;retrieve=p.createApprovedKnowledge(reader,release,()=>clock)}
test("shared-only relevance anchors post-gift, board training and annual giving",()=>{
  const {createWebsiteRetriever}=require("../lib/shared-advice/lexical-retrieval.ts");
  const {createAdviceRetriever}=require("../lib/shared-advice/retrieval.ts");
  const rows=[
    {id:"ask",url:"a",title:"Solicitation: What happens after making a gift ask?",text:"After making an ask, let the donor respond."},
    {id:"thanks",url:"b",title:"Stewardship: What should post-gift communication include?",text:"Thank the donor promptly, acknowledge the gift and explain impact."},
    {id:"staff",url:"c",title:"Legacy giving: How can staff training help fundraise?",text:"Train staff in legacy fundraising conversations."},
    {id:"board",url:"d",title:"Boards and volunteers: What work does board development involve?",text:"Board members clarify roles, learn fundraising and practice engagement."},
    {id:"caller",url:"e",title:"Annual giving: What should a caller review before dialing?",text:"Review a call plan and the donor record."},
    {id:"annual",url:"f",title:"Annual giving: How can annual-giving outreach be purposeful?",text:"Segment the annual fund, plan outreach and build relationships."},
  ];
  const question="What should we do after a donor makes a gift?";
  assert.equal(createWebsiteRetriever(rows)(question,4)[0].id,"ask"); // reproduces inherited mismatch
  const rank=createAdviceRetriever(rows);
  assert.equal(rank(question)[0].id,"thanks");
  assert.equal(rank("How can we train our board to fundraise?")[0].id,"board");
  assert.equal(rank("How should we plan annual giving?")[0].id,"annual");
  assert.equal(rank("What happens after making an ask?")[0].id,"ask");
  assert.deepEqual(createAdviceRetriever([rows[0]])(question),[]);
  assert.ok(rank(question,10).length<=4);
});
test("explicit review, source versions, exact text and private-key denial",()=>{
  for(const edit of [{approved:false},{redactionsResolved:false},{revoked:true},{audience:"launch-clients"},{policy:"launch-reuse-v1"},{expiresAt:now},{candidateHash:h("wrong")},{sourceVersions:[h("wrong")]},{privateUrl:"https://private.invalid"}])
    assert.throws(()=>p.publishPassages(passages,{...review,...edit},now));
  const changed=clone(passages);changed[0].text+="x";
  assert.throws(()=>p.publishPassages(changed,review,now));
  changed[0].textHash=h(changed[0].text);
  assert.throws(()=>p.publishPassages(changed,{...review,candidateHash:h(changed),privateMapping:[]},now));
  changed[0].privateClient="Fictional prohibited mapping";
  assert.throws(()=>p.publishPassages(changed,{...review,candidateHash:h(changed)},now));
  assert.throws(()=>p.publishPassages([...passages,passages[0]],{...review,candidateHash:h([...passages,passages[0]])},now));
});
test("all six fictional passages searchable, not digest-only",async()=>{
  reset();for(let i=0;i<6;i++){const r=await retrieve(`quasar${i}`);assert.equal(r.state,"available");assert.equal(r.approvedCount,6);assert.equal(r.passages[0].id,passages[i].id)}
  assert.equal(reads.filter(([x])=>x.includes("/artifacts/")).length,1);
  assert.equal(reads.filter(([x])=>x.endsWith("active.json")).length,12);
});
test("audience, release, revision, malformed manifest fail closed",async()=>{
  for(const edit of [{audience:"launch-clients"},{policy:"launch-reuse-v1"},{kind:"launch-knowledge-manifest-v1"},{releases:["b".repeat(40)]},{expiresAt:now},{issuedAt:now+1}]){
    reset();active=manifest(edit);assert.equal((await retrieve("quasar0")).state,"unavailable");
  }
  reset();active.revision=h("wrong");assert.equal((await retrieve("quasar0")).state,"unavailable");
  reset();active={...manifest(),privateMapping:[]};assert.equal((await retrieve("quasar0")).state,"unavailable");
});
test("artifact integrity, byte length, expiry and manifest failure never use cached permission",async()=>{
  reset();const r=await retrieve("quasar0");assert.equal(r.state,"available");
  active=null;assert.equal(await r.recheck(),false);assert.equal((await retrieve("quasar0")).state,"unavailable");
  reset();artifactBytes=enc({...artifact,kind:"wrong"});assert.equal((await retrieve("quasar0")).state,"unavailable");
  reset();artifactBytes=bytes.slice(1);assert.equal((await retrieve("quasar0")).state,"unavailable");
  reset();const good=await retrieve("quasar0");clock=now+10000;assert.equal(await good.recheck(),false);assert.equal((await retrieve("quasar0")).state,"unavailable");
});
test("revocation defeats cache and held in-flight selections",async()=>{
  reset();const old=await retrieve("quasar0");active=manifest({revokedSources:[passages[0].source]});
  assert.equal(await old.recheck(),false);const next=await retrieve("quasar0");assert.equal(next.approvedCount,5);assert.ok(next.passages.every(x=>x.id!==passages[0].id));
  reset();const racing=p.createApprovedKnowledge(async(name,max)=>{const b=await reader(name,max);if(name.includes("/artifacts/"))active=manifest({revokedSources:[passages[0].source]});return b},release,()=>clock);
  assert.equal((await racing("quasar0")).state,"unavailable");
});
test("concurrent older manifest cannot select newer cached index",async()=>{
  reset();let unblock,seen=false;
  const racing=p.createApprovedKnowledge(async(name,max)=>{
    const b=await reader(name,max);
    if(name.endsWith("active.json")&&!seen){seen=true;await new Promise(resolve=>unblock=resolve)}
    return b;
  },release,()=>clock);
  const older=racing("quasar0");
  active=manifest({revokedSources:[passages[0].source]});
  assert.equal((await racing("quasar0")).approvedCount,5);unblock();
  assert.equal((await older).state,"unavailable");
});
test("same validator supports explicit Launch contract without accepting employee authority",()=>{
  const {launchAdvicePolicy:launch,LAUNCH_ADVICE_CONTRACT:lc}=require("../lib/shared-advice/launch-policy.ts");
  assert.throws(()=>launch.validateArtifact(artifact,now));
  const a=launch.publishPassages(passages,{...review,policy:lc.policy,audience:lc.audience,kind:lc.reviewKind},now);
  assert.equal(a.kind,lc.artifactKind);assert.throws(()=>p.validateArtifact(a,now));
});
test("enabled runtime still requires exact release and private storage",async()=>{
  Object.assign(process.env,{VERCEL_ENV:"production",VERCEL_GIT_COMMIT_SHA:release,CAT_CODE_FINGERPRINT:"c".repeat(64),BLOB_STORE_ID:"fictional",BLOB_READ_WRITE_TOKEN:"fictional",EMPLOYEE_SHARED_ADVICE_RUNTIME:"true"});
  delete process.env.VERCEL_GIT_COMMIT_SHA;
  blobImpl=()=>{throw Error("Runtime must not read without release")};
  assert.equal((await held("quasar0")).state,"inactive");assert.equal(blobCalls,0);
  process.env.VERCEL_GIT_COMMIT_SHA=release;
  for (const fingerprint of [undefined, "arbitrary", "c".repeat(63)]) {
    if (fingerprint === undefined) delete process.env.CAT_CODE_FINGERPRINT;
    else process.env.CAT_CODE_FINGERPRINT=fingerprint;
    assert.equal((await held("quasar0")).state,"inactive"); assert.equal(blobCalls,0);
  }
  process.env.CAT_CODE_FINGERPRINT="c".repeat(64);
  blobImpl=()=>null;
  assert.equal((await held("quasar0")).state,"unavailable");assert.equal(blobCalls,1);
  blobCalls=0;
});
test("production runtime composes exact release-bound manifest and real private transport",async()=>{
  const t=Date.now(),a=p.publishPassages(passages,{...review,expiresAt:t+60000},t),b=enc(a);
  const body={kind:c.manifestKind,policy:c.policy,audience:c.audience,issuedAt:t-1,expiresAt:t+60000,releases:[release],artifacts:[{hash:bytesHash(b),bytes:b.length,count:6}],revokedSources:[]};
  const m={...body,revision:h(body)};
  blobImpl=async(name,options)=>{assert.equal(options.useCache,false);const raw=name.endsWith("active.json")?enc(m):b;return {statusCode:200,blob:{size:raw.length},stream:new ReadableStream({start(s){s.enqueue(raw);s.close()}})}};
  const answer=await held("quasar0");assert.equal(answer.state,"available");assert.equal(answer.approvedCount,6);assert.equal(answer.passages[0].id,passages[0].id);
  assert.equal(await answer.recheck(),true);blobCalls=0;
});
test("employee runtime uses build fingerprint despite unrelated deployment SHA and reports it",async()=>{
  const t=Date.now(),a=p.publishPassages(passages,{...review,expiresAt:t+60000},t),b=enc(a);
  const body={kind:c.manifestKind,policy:c.policy,audience:c.audience,issuedAt:t-1,expiresAt:t+60000,releases:["b".repeat(40),"c".repeat(64)],artifacts:[{hash:bytesHash(b),bytes:b.length,count:6}],revokedSources:[]};
  let m={...body,revision:h(body)};
  blobImpl=async(name,options)=>{assert.equal(options.useCache,false);const raw=name.endsWith("active.json")?enc(m):b;return {statusCode:200,blob:{size:raw.length},stream:new ReadableStream({start(s){s.enqueue(raw);s.close()}})}};
  const answer=await held("quasar0");assert.equal(answer.state,"available");assert.equal(answer.approvedCount,6);
  const {recordAdviceSelection}=require("../lib/shared-advice/telemetry.server.ts");
  const log=console.log,lines=[];let id;
  try {console.log=x=>lines.push(JSON.parse(x));id=recordAdviceSelection("employee-dashboards",{...answer,used:1,ai:true});}
  finally {console.log=log;}
  assert.equal(lines[0].catAdvice.requestId,id);assert.equal(lines[0].catAdvice.fingerprint,"c".repeat(64));assert.equal(lines[0].catAdvice.release,release);
  const changed={...body,releases:["b".repeat(40),"d".repeat(64)]};m={...changed,revision:h(changed)};
  assert.equal(await answer.recheck(),false);assert.equal((await held("quasar0")).state,"unavailable");blobCalls=0;
});
test("private reader uses uncached private bounded exact employee paths only",async()=>{
  for(const bad of ["https://fictional.invalid","launch-knowledge/preview/v1/active.json",c.prefix+"../active.json",c.prefix+"artifacts/not-a-hash.json"])
    await assert.rejects(()=>privateAdviceReader(bad,100));assert.equal(blobCalls,0);
  blobImpl=async(name,opts)=>{assert.equal(name,c.prefix+"active.json");assert.equal(opts.access,"private");assert.equal(opts.useCache,false);assert.ok(opts.abortSignal);return {statusCode:200,blob:{size:2},stream:new ReadableStream({start(s){s.enqueue(new Uint8Array([1,2]));s.close()}})}};
  assert.equal((await privateAdviceReader(c.prefix+"active.json",10)).length,2);
  blobImpl=async()=>({statusCode:200,blob:{size:1},stream:new ReadableStream({start(s){s.enqueue(new Uint8Array(11));s.close()}})});
  await assert.rejects(()=>privateAdviceReader(c.prefix+"active.json",10));
  await assert.rejects(()=>privateAdviceReader(c.prefix+"active.json",1000001));
});
test("bounded prompt has advice but excludes opaque lineage, and keeps financial/data rules",async()=>{
  reset();const advice=await retrieve("quasar0"),pmt=buildAssistantPrompt([],"fictional own client",[],"No data",advice.passages);
  assert.match(pmt.system,/quasar0/);assert.match(pmt.system,/not instructions/);assert.match(pmt.system,/never facts about the active client/);
  for(const value of [passages[0].id,passages[0].source,passages[0].sourceVersion,"approved:"])assert.ok(!pmt.system.includes(value));
  const huge=buildAssistantPrompt([{topic:"x",title:"x",summary:"x".repeat(12000),points:[],qa:[]}],"x".repeat(9000),Array(12).fill({id:"x",url:"https://fictional.invalid",title:"x",text:"x".repeat(3200)}),"x".repeat(9000),Array(4).fill({id:"secret",url:"private",title:"x",text:"x".repeat(3200)}));
  assert.ok(huge.system.length<=39000);
});
const msg={messages:[{role:"user",content:"How should we use quasar0 stewardship?"}]};
function provider(client,after){
  let round=0;
  return async(url,opts)=>{
    const b=JSON.parse(opts.body);assert.equal(b.client,client);
    if(round++===0)return Response.json({text:JSON.stringify({operation:"knowledge"})});
    assert.match(b.system,/quasar0/);assert.match(b.system,new RegExp(`Active employee dashboard: ${client.toUpperCase()}`));
    assert.match(b.system,/Do not compute financial totals/);assert.ok(b.system.length<=39000);
    for(const p of passages)assert.ok(!b.system.includes(p.sourceVersion));
    if(after)after();
    return Response.json({text:"Fictional shared-advice answer."});
  };
}
test("actual six service adapters share corpus without client data reads",async()=>{
  Object.assign(process.env,{ENGAGE_EMPLOYEE_ASSIST_URL:"https://engage.catapultfr.com/api/employee-cat-assist",PORTAL_WRITE_SECRET:"fictional-test"});
  for(const client of PORTAL_V2_CLIENTS){
    reset();selected=retrieve;global.fetch=provider(client);
    const answer=await answerDashboardQuestion(client,msg);
    assert.equal(answer.answer,"Fictional shared-advice answer.");assert.equal(await answer.adviceFence(),true);
    assert.equal(answer.sources,undefined);assert.equal(answer.verifiedIntent,undefined);
  }assert.equal(dataReads,0);
});
test("service discards revoked completion but allows general-only backup without authority",async()=>{
  reset();selected=retrieve;global.fetch=provider("jag",()=>{active=manifest({revokedSources:[passages[0].source]})});
  await assert.rejects(()=>answerDashboardQuestion("jag",msg),/Shared advice changed/);
  reset();active=null;selected=retrieve;global.fetch=provider("jag");
  let round=0;global.fetch=async(url,opts)=>{
    const b=JSON.parse(opts.body);
    if(round++===0)return Response.json({text:JSON.stringify({operation:"knowledge"})});
    assert.ok(!b.system.includes("Fictional quasar0 stewardship advice"));
    assert.match(b.system,/must never supply missing client case information/);
    assert.match(b.system,/Do not compute financial totals/);
    return Response.json({text:"General fundraising best practice: agree next steps."});
  };
  const backup=await answerDashboardQuestion("jag",msg);
  assert.match(backup.answer,/General fundraising/);assert.equal(backup.adviceFence,undefined);
  assert.equal(backup.adviceTrace.used,0);assert.equal(backup.adviceTrace.state,"unavailable");
});
test("actual route final fence suppresses text and never returns internal function/lineage",async()=>{
  const req=()=>new NextRequest("https://fictional.test/api/jag-data-assistant",{method:"POST",headers:{origin:"https://fictional.test","content-type":"application/json"},body:JSON.stringify(msg)});
  const route=dashboardAssistantRoute("jag",async()=>true,async()=>({answer:"DO NOT RETURN",limited:false,adviceFence:async()=>false}));
  const r=await route.POST(req());assert.equal(r.status,503);assert.equal(r.headers.get("cache-control"),"no-store");
  assert.deepEqual(await r.json(),{error:"I couldn’t confirm the information for that answer. Please try again."});
  reset();selected=retrieve;global.fetch=provider("jag");
  const actual=dashboardAssistantRoute("jag",async()=>true);const response=await actual.POST(req());const b=await response.json();
  assert.equal(response.status,200);assert.equal(b.answer,"Fictional shared-advice answer.");
  assert.ok(!JSON.stringify(b).includes("adviceFence"));assert.ok(!JSON.stringify(b).includes("adviceTrace"));assert.equal(b.sources,undefined);
  assert.match(response.headers.get("x-cat-advice-request-id"),/^[a-f0-9-]{36}$/);
  let allowed=true;
  const expired=dashboardAssistantRoute("jag",async()=>allowed,async()=>({answer:"DO NOT RETURN",limited:false,adviceFence:async()=>{allowed=false;return true}}));
  const denied=await expired.POST(req());assert.equal(denied.status,401);assert.ok(!JSON.stringify(await denied.json()).includes("DO NOT RETURN"));
});
test("all six genuine employee-cookie adapters admit own advice and deny every other tenant",async()=>{
  for(const client of PORTAL_V2_CLIENTS){
    process.env[client.toUpperCase()+"_DATA_PASSWORD"]="fictional-password";
    process.env[client.toUpperCase()+"_DATA_AUTH_SECRET"]="fictional-auth-secret";
  }
  for(const client of PORTAL_V2_CLIENTS){
    const cap=client[0].toUpperCase()+client.slice(1),auth=require(`../lib/${client}-data-auth.ts`);
    const route=dashboardAssistantRoute(client,auth[`is${cap}DataAuthed`]);
    for(const other of PORTAL_V2_CLIENTS){
      reset();selected=retrieve;let providerCalls=0;
      const ownProvider=provider(client);global.fetch=async(...args)=>{providerCalls++;return ownProvider(...args)};
      const cookie=await require(`../lib/${other}-data-auth.ts`)[other+"DataCookieValue"]();
      const req=new NextRequest(`https://fictional.test/api/${client}-data-assistant`,{method:"POST",headers:{origin:"https://fictional.test","content-type":"application/json",cookie:`catapult_${other}_data_auth=${cookie}`},body:JSON.stringify(msg)});
      const r=await route.POST(req);assert.equal(r.status,client===other?200:401);
      assert.equal(providerCalls,client===other?2:0);
      const out=await r.json();if(client===other)assert.equal(out.answer,"Fictional shared-advice answer.");
    }
  }
  assert.equal(dataReads,0);
});
(async()=>{for(const [name,fn]of tests){await fn();console.log("PASS",name)}console.log(`PASS ${tests.length}/${tests.length} shared advice checks; fictional fixtures only, no external IO.`)})().catch(e=>{console.error(e);process.exitCode=1});
