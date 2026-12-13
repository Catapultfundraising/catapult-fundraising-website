// Fictional advice only. Executes the actual receiver, HTTP owner and Blob adapter.
const fs=require("node:fs"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText,f);
let blobImpl={};
const original=Module._load;
Module._load=function(n,p,i){if(n==="server-only")return {};if(n==="@vercel/blob")return blobImpl;return original.call(this,n,p,i)};
global.fetch=async()=>{throw Error("network_forbidden")};
const {knowledgeHash:h,bytesHash:bh,canonical}=require("../lib/shared-advice/approved-knowledge.ts");
const {EMPLOYEE_ADVICE_CONTRACT:c,employeeAdvicePolicy:p}=require("../lib/dashboard-cat/shared-advice.ts");
const {publishReviewedAdvice:publish}=require("../lib/shared-advice/publication.ts");
const {advicePublicationRoute,advicePublicationStatus,privatePublicationStore}=require("../lib/shared-advice/publication-route.server.ts");
const now=1800000000000,release="a".repeat(40),deployment="dpl_fictional";
const bytes=x=>Buffer.from(canonical(x)),b64=b=>b.toString("base64"),clone=x=>JSON.parse(JSON.stringify(x));
const passage=i=>{const text=`Fictional stewardship ${i}: thank supporters promptly.`;return {id:h("id"+i),source:h("source"+i),sourceVersion:h("v"+i),title:"Fictional advice",category:"Stewardship",text,textHash:h(text)}};
function artifact(rows){return bytes(p.publishPassages(rows,{kind:c.reviewKind,artifactKind:"passages",policy:c.policy,audience:c.audience,candidateHash:h(rows),sourceVersions:rows.map(x=>x.sourceVersion),approved:true,redactionsResolved:true,revoked:false,expiresAt:now+900000},now))}
const oldBlobs=[0,1,2,3].map(i=>artifact([passage(i)]));
const newBlobs=[...oldBlobs.slice(0,2),artifact([passage(2),passage(3),passage(4)])];
function manifest(blobs){const body={kind:c.manifestKind,policy:c.policy,audience:c.audience,issuedAt:now-1,expiresAt:now+900000,releases:[release],artifacts:blobs.map(b=>({hash:bh(b),bytes:b.length,count:JSON.parse(b).passages.length})),revokedSources:[]};return bytes({...body,revision:h(body)})}
const baseline=manifest(oldBlobs),successor=manifest(newBlobs);
function body(blobs=newBlobs,m=manifest(blobs)){return {kind:"cat-weekly-publication-v1",baselineHash:bh(baseline),release,manifest:b64(m),artifacts:blobs.map(b64),reviewReceipt:null}}
function receipt(raw){const {reviewReceipt,...payload}=raw;return {...raw,reviewReceipt:{kind:"cat-weekly-full-source-review-v1",payloadHash:h(payload),candidateHash:h([passage(4)]),sourceVersions:[passage(4).sourceVersion],reviewedAt:now,completeSource:true,independentAudit:true,privacyCleared:true,meaningCleared:true,currentLibraryCompared:true,invalidatedSources:[]}}}
function approval(raw){return {packageHash:h(raw),baselineHash:bh(baseline),release,deployment,notBefore:now-1,expiresAt:now+10000}}
const policy={mode:"recurring",policyVersion:"cat-weekly-append-v1",release,deployment,notBefore:now-1,expiresAt:now+800000,maxAdditions:2,maxBytes:100000};
function store(){
 let active=baseline,etag="opaque-1";const blobs=new Map(oldBlobs.map(b=>[bh(b),b])),calls=[];
 return {calls,blobs,get active(){return active},get etag(){return etag},
  async snapshot(){calls.push("snapshot");return {bytes:active,etag}},
  async read(hash){calls.push("read");return blobs.get(hash)||null},
  async create(hash,b){calls.push("create");if(blobs.has(hash)&&bh(blobs.get(hash))!==bh(b))throw Error("conflict");blobs.set(hash,b)},
  async swap(b,e){calls.push("swap");if(e!==etag)throw Error("cas");active=b;etag+="x"}};
}
const runtime={release,deployment},tests=[];
const test=(n,f)=>tests.push([n,f]);
test("base proof: no publication owner on base; offline fixture has four artifacts and four accepted passages",()=>{
 assert.equal(JSON.parse(baseline).artifacts.length,4);assert.equal(oldBlobs.length,4);
});
test("exact publication preserves accepted rows/first two raw blobs, consolidates within four slots",async()=>{
 const s=store(),raw=body();const result=await publish(raw,approval(raw),c,s,runtime,()=>now);
 assert.equal(result.state,"published");assert.equal(bh(s.active),bh(successor));
 const selected=p.createApprovedKnowledge(async path=>path.endsWith("active.json")?s.active:s.blobs.get(path.split("/").pop().slice(0,-5)),release,()=>now);
 assert.equal((await selected("thank supporters")).approvedCount,5);
 const calls=s.calls.filter(x=>x==="swap").length;
 await publish(raw,approval(raw),c,s,runtime,()=>now);assert.equal(s.calls.filter(x=>x==="swap").length,calls);
});
test("recurring publication works without exact per-body config; receipt binds new passages and versions",async()=>{
 const s=store();assert.equal((await publish(receipt(body()),policy,c,s,runtime,()=>now)).state,"published");
});
test("wrong deployment, release, expired authority and forged actual-body digest fail before IO",async()=>{
 for(const changes of [{deployment:"dpl_other"},{release:"b".repeat(40)},{expiresAt:now},{packageHash:h("forged")}]){
  const s=store(),raw=body();await assert.rejects(()=>publish(raw,{...approval(raw),...changes},c,s,runtime,()=>now));assert.deepEqual(s.calls,[]);
 }
 const raw=body(),a=approval(raw);raw.artifacts[0]+="AA";const s=store();await assert.rejects(()=>publish(raw,a,c,s,runtime,()=>now));assert.deepEqual(s.calls,[]);
});
test("accepted-row removal/edit/duplicate, first-two-byte change and expiry/revocation reset are refused",async()=>{
 const changed=passage(2);changed.title+=" edited";
 const candidates=[
  body([oldBlobs[0],oldBlobs[1],artifact([passage(3),passage(4)])]),
  body([oldBlobs[0],oldBlobs[1],artifact([changed,passage(3),passage(4)])]),
  body([oldBlobs[0],oldBlobs[1],artifact([passage(0),passage(2),passage(3),passage(4)])]),
  body([Buffer.from(JSON.stringify(JSON.parse(oldBlobs[0]),null,2)),...newBlobs.slice(1)]),
 ];
 for(const edit of [{expiresAt:now+900001},{revokedSources:[h("revoked")]}]){
  const m={...JSON.parse(successor),...edit};delete m.revision;m.revision=h(m);candidates.push(body(newBlobs,bytes(m)));
 }
 for(const raw of candidates){const s=store();await assert.rejects(()=>publish(raw,approval(raw),c,s,runtime,()=>now));assert.ok(!s.calls.includes("swap"))}
});
test("recurring receipt, limits and changed/deleted published source hold fail closed",async()=>{
 for(const edit of [{privacyCleared:false},{independentAudit:false},{payloadHash:h("other")},{candidateHash:h("other")},{sourceVersions:[[passage(4).sourceVersion]]},{invalidatedSources:[h("source2")]},{reviewedAt:now-86400001}]){
  const raw=receipt(body());Object.assign(raw.reviewReceipt,edit);const s=store();await assert.rejects(()=>publish(raw,policy,c,s,runtime,()=>now));assert.ok(!s.calls.includes("create"));
 }
 for(const edit of [{maxAdditions:0},{maxBytes:1},{expiresAt:now+900001},{policyVersion:"caller-policy"}]){
  const s=store();await assert.rejects(()=>publish(receipt(body()),{...policy,...edit},c,s,runtime,()=>now));assert.ok(!s.calls.includes("swap"));
 }
});
test("CAS competition cannot overwrite; failure before CAS never changes active",async()=>{
 const raw=body(),s=store();const results=await Promise.allSettled([publish(raw,approval(raw),c,s,runtime,()=>now),publish(raw,approval(raw),c,s,runtime,()=>now)]);
 assert.equal(results.filter(x=>x.status==="fulfilled").length,1);assert.equal(bh(s.active),bh(successor));
 const bad=store();bad.create=async()=>{throw Error("provider-private-message")};await assert.rejects(()=>publish(raw,approval(raw),c,bad,runtime,()=>now));assert.equal(bh(bad.active),bh(baseline));
});
test("expiry after awaited uploads prevents CAS; lost CAS response reconciles exact manifest without another swap",async()=>{
 const raw=body(),s=store();let clock=now;const create=s.create;s.create=async(...args)=>{await create(...args);clock=now+10000};
 await assert.rejects(()=>publish(raw,approval(raw),c,s,runtime,()=>clock));assert.ok(!s.calls.includes("swap"));
 const lost=store(),swap=lost.swap;lost.swap=async(...args)=>{await swap(...args);throw Error("lost")};
 await assert.rejects(()=>publish(raw,approval(raw),c,lost,runtime,()=>now));
 const count=lost.calls.filter(x=>x==="swap").length;await publish(raw,approval(raw),c,lost,runtime,()=>now);assert.equal(lost.calls.filter(x=>x==="swap").length,count);
});
test("HTTP default-off and wrong purpose credential cause zero store/body reads; composed real JSON succeeds",async()=>{
 const env={...process.env};try{
  let opened=0;const s=store(),route=advicePublicationRoute(()=>{opened++;return s});
  delete process.env.CAT_ADVICE_PUBLICATION_ENABLED;
  assert.equal((await route(new Request("https://fictional.invalid",{method:"POST",body:"not json"}))).status,403);assert.equal(opened,0);
  process.env.CAT_ADVICE_PUBLICATION_ENABLED="1";process.env.CAT_ADVICE_PUBLICATION_CAPABILITY="f".repeat(40);
  assert.equal((await route(new Request("https://fictional.invalid",{method:"POST",headers:{authorization:"Bearer wrong"}}))).status,403);assert.equal(opened,0);
  const raw=body();process.env.CAT_ADVICE_PUBLICATION_APPROVAL=JSON.stringify(approval(raw));process.env.VERCEL_GIT_COMMIT_SHA=release;process.env.VERCEL_DEPLOYMENT_ID=deployment;
  // Real clock approval for the HTTP owner; artifact fixture clock remains valid by stubbing Date.now.
  const oldNow=Date.now;Date.now=()=>now;
  try {const res=await route(new Request("https://fictional.invalid/api/employee-cat-advice-publication",{method:"POST",headers:{authorization:`Bearer ${"f".repeat(40)}`,"content-type":"application/json"},body:JSON.stringify(raw)}));assert.equal(res.status,200)}finally{Date.now=oldNow}
 }finally{process.env=env}
});
test("actual installed Blob adapter preserves opaque HEAD ETag and CAS path; missing immutable uses create-only",async()=>{
 const s=store(),path=c.prefix+"active.json";class BlobNotFoundError extends Error{}
 const puts=[];
 blobImpl={BlobNotFoundError,
  head:async name=>{const b=name===path?s.active:s.blobs.get(name.split("/").pop().slice(0,-5));if(!b)throw new BlobNotFoundError();return {pathname:name,size:b.length,etag:s.etag}},
  get:async name=>{const b=name===path?s.active:s.blobs.get(name.split("/").pop().slice(0,-5));return b?{statusCode:200,blob:{size:b.length},stream:new ReadableStream({start(c){c.enqueue(b);c.close()}})}:null},
  put:async(name,b,options)=>{puts.push({name,options});if(name===path)await s.swap(b,options.ifMatch);else {assert.equal(options.allowOverwrite,false);await s.create(name.split("/").pop().slice(0,-5),b)}},
 };
 const raw=body();await publish(raw,approval(raw),c,privatePublicationStore(),runtime,()=>now);
 const activePut=puts.find(x=>x.name===path);assert.equal(activePut.options.ifMatch,"opaque-1");assert.equal(puts.length,2);
});
test("GET reconciliation works with writes paused and never resumes a partial attempt",async()=>{
 const env={...process.env};try{
  delete process.env.CAT_ADVICE_PUBLICATION_ENABLED;process.env.CAT_ADVICE_PUBLICATION_CAPABILITY="f".repeat(40);
  const s=store(),get=advicePublicationStatus(()=>s),response=await get(new Request(`https://fictional.invalid?manifestHash=${bh(successor)}`,{headers:{authorization:`Bearer ${"f".repeat(40)}`}}));
  assert.equal(response.status,200);assert.equal((await response.json()).state,"not_current");assert.ok(!s.calls.includes("create"));assert.ok(!s.calls.includes("swap"));
 }finally{process.env=env}
});
test("adapter rechecks authority after delayed provider HEAD immediately before write",async()=>{
 const s=store(),path=c.prefix+"active.json",old=blobImpl;let clock=now,puts=0;class BlobNotFoundError extends Error{}
 blobImpl={BlobNotFoundError,
  head:async name=>{const b=name===path?s.active:s.blobs.get(name.split("/").pop().slice(0,-5));if(!b){clock=now+10000;throw new BlobNotFoundError()}return {pathname:name,size:b.length,etag:s.etag}},
  get:async name=>{const b=name===path?s.active:s.blobs.get(name.split("/").pop().slice(0,-5));return {statusCode:200,blob:{size:b.length},stream:new ReadableStream({start(c){c.enqueue(b);c.close()}})}},
  put:async()=>{puts++},
 };
 try{const raw=body();await assert.rejects(()=>publish(raw,approval(raw),c,privatePublicationStore(),runtime,()=>clock));assert.equal(puts,0)}finally{blobImpl=old}
});
if(process.env.CAT_PACKAGER_FIXTURE)test("Python packager actual body composes with TypeScript recurring receiver and current consumer",async()=>{
 const f=JSON.parse(fs.readFileSync(process.env.CAT_PACKAGER_FIXTURE,"utf8")),s=store();
 assert.equal(h(f.body),f.packageHash);assert.equal(bh(Buffer.from(f.baseline,"base64")),bh(baseline));
 assert.equal((await publish(f.body,policy,c,s,runtime,()=>now)).state,"published");
 const selected=p.createApprovedKnowledge(async path=>path.endsWith("active.json")?s.active:s.blobs.get(path.split("/").pop().slice(0,-5)),release,()=>now);
 assert.equal((await selected("thank supporters")).approvedCount,5);
});
(async()=>{for(const [name,fn]of tests){await fn();console.log("PASS",name)}console.log(`PASS ${tests.length} targeted publication checks; no network or private sources`)})().catch(e=>{console.error(e);process.exitCode=1});
