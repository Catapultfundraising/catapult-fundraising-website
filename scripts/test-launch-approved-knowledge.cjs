// Fictional-only, actual export -> artifact -> private read owner -> lexical retrieval -> prompt/route.
// No real Blob/AI/source integration calls. Approval fixtures are NOT real publication approvals.
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),Module=require("node:module"),ts=require("typescript"),cp=require("node:child_process");
const root=process.cwd(),original=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
let session=null,store,transport=async()=>null,retrieve,blobGet,blobCalls=0;
Module._load=function(n,p,main){
 if(n==="server-only")return{};
 if(n==="@vercel/blob")return{get:(...a)=>{blobCalls++;return blobGet(...a)}};
 if(n==="@/lib/campaign-platform/server")return{currentSession:async()=>session,getStore:async()=>store};
 if(n==="@/lib/campaign-platform/ai-complete")return{complete:(...a)=>transport(...a)};
 if(n==="@/lib/campaign-platform/approved-knowledge.server")return{retrieveApprovedKnowledge:q=>retrieve(q)};
 if(n.startsWith("@/"))n=path.join(root,n.slice(2));
 return original.call(this,n,p,main);
};
const K=require("../lib/campaign-platform/approved-knowledge.ts");
const server=require("../lib/campaign-platform/approved-knowledge.server.ts");
const {buildAssistantPrompt,TOPICS}=require("../lib/campaign-platform/assistant.ts");
const {MemoryStore}=require("../lib/campaign-platform/store.ts");
const route=require("../app/api/campaign-platform/assistant/route.ts");
const base=fs.mkdtempSync(path.join(os.tmpdir(),"launch-knowledge-proof-")),release="a".repeat(40),prefix="launch-advice/reviewed/v1/";
const clone=v=>JSON.parse(JSON.stringify(v)),encode=v=>Buffer.from(JSON.stringify(v));
const source=K.knowledgeHash("fictional approved training"),version=K.knowledgeHash("fictional source version");
const candidates=["orchard","marigold","tamarind","kingfisher","waterlily","cormorant"].map((word,i)=>({
 id:K.knowledgeHash(`fictional passage ${i}`),source:K.knowledgeHash(`fictional source ${i}`),sourceVersion:version,
 title:`${word} volunteer coaching`,category:"Fictional reusable training",
 text:`For ${word} volunteer preparation, practice a short opening and a listening question. Review a clear next step before the conversation ends.`,
 textHash:K.knowledgeHash(`For ${word} volunteer preparation, practice a short opening and a listening question. Review a clear next step before the conversation ends.`)
}));
const review=(candidate,kind="passages",extras={})=>({kind:"launch-advice-review-v1",artifactKind:kind,policy:K.REUSE_POLICY,audience:K.REUSE_AUDIENCE,candidateHash:K.knowledgeHash(candidate),sourceVersions:[version],approved:true,redactionsResolved:true,revoked:false,expiresAt:Date.now()+600000,...extras});
function manifest(artifactBytes,extras={}){
 const body={kind:"launch-advice-manifest-v1",policy:K.REUSE_POLICY,audience:K.REUSE_AUDIENCE,issuedAt:Date.now()-1000,expiresAt:Date.now()+600000,releases:[release],artifacts:[{hash:K.bytesHash(artifactBytes),bytes:artifactBytes.length,count:candidates.length}],revokedSources:[],...extras};
 return{...body,revision:K.knowledgeHash(body)};
}
let artifacts=new Map(),active,artifactBytes,selection,passed=0;
async function test(name,fn){await fn();console.log(`ok ${++passed} - ${name}`)}
function write(name,v){const f=path.join(base,name);fs.writeFileSync(f,JSON.stringify(v));return f}
function exportCli(candidate,r,out=path.join(base,"artifact.json"),kind="passages"){
 return cp.spawnSync(process.execPath,[path.join(root,"scripts/export-approved-knowledge.cjs"),"--kind",kind,"--candidate",write("candidate.json",candidate),"--review",write("review.json",r),"--out",out],{encoding:"utf8"});
}
function setBlob(){
 blobGet=async(p,options)=>{
  assert.equal(options.access,"private");assert.equal(options.useCache,false);assert.ok(options.abortSignal);
  const bytes=p===prefix+"active.json"?encode(active):artifacts.get(p);
  if(!bytes)return null;
  return{statusCode:200,blob:{size:bytes.length},stream:new ReadableStream({start(c){c.enqueue(bytes.subarray(0,31));c.enqueue(bytes.subarray(31));c.close()}})};
 };
}
const owner={email:"knowledge-owner@example.invalid",tenantId:"knowledge-owner"},viewer={email:"knowledge-reader@example.invalid",tenantId:"knowledge-reader"},other={email:"knowledge-other@example.invalid",tenantId:"knowledge-other"};
const campaign={id:"t-knowledge-fictional",name:"Fictional Center",goal:2500000,createdAt:"",gifts:[],prospects:[]},ref={id:campaign.id,tenantId:owner.tenantId};
const request=(q,extra={})=>new Request("https://fictional.invalid/api/campaign-platform/assistant",{method:"POST",headers:{origin:"https://fictional.invalid","content-type":"application/json"},body:JSON.stringify({campaignId:ref.id,ownerTenant:ref.tenantId,messages:[{role:"user",content:q}],...extra})});
(async()=>{try{
 await test("actual CLI publishes exact reviewed fixture, not a digest-selected subset",()=>{
  const r=exportCli(candidates,review(candidates));assert.equal(r.status,0,r.stderr);
  artifactBytes=fs.readFileSync(path.join(base,"artifact.json"));const a=JSON.parse(artifactBytes);
  assert.deepEqual(a.passages,candidates);assert.equal(K.validateArtifact(a).passages.length,6);
  active=manifest(artifactBytes);artifacts.set(prefix+`artifacts/${K.bytesHash(artifactBytes)}.json`,artifactBytes);setBlob();
 });
 await test("CLI refuses absent approval and preserves old output bytes on all rejected candidates",()=>{
  const out=path.join(base,"protected.json");fs.writeFileSync(out,"PREVIOUS_APPROVED");
  const badReviews=[null,...[{approved:false},{redactionsResolved:false},{revoked:true},{audience:"public"},{policy:"all-clients"},{candidateHash:"0".repeat(64)},{sourceVersions:["no-source-hash"]},{expiresAt:Date.now()-1},{privateMapping:"PRIVATE"}].map(x=>review(candidates,"passages",x))];
  for(const r of badReviews){assert.notEqual(exportCli(candidates,r,out).status,0);assert.equal(fs.readFileSync(out,"utf8"),"PREVIOUS_APPROVED")}
 });
 await test("same-size edit, source version/hash, unknown trace, duplicates and oversize fail closed",()=>{
  const edit=clone(candidates);edit[0].text=edit[0].text.replace("short","brief");assert.throws(()=>K.publishPassages(edit,review(candidates)));
  for(const mutate of [
   p=>p[0].sourceVersion="b".repeat(64),p=>p[0].textHash="c".repeat(64),p=>p[0].privateTrace="PRIVATE",
   p=>p.push(clone(p[0])),p=>p[0].text="x".repeat(3201),p=>p[0].source="raw-client-name",p=>p[0].title="bad"+String.fromCharCode(0)
  ]){const p=clone(candidates);mutate(p);assert.throws(()=>K.publishPassages(p,review(p)))}
  assert.throws(()=>K.publishPassages(Array(2001).fill(candidates[0]),review(Array(2001).fill(candidates[0]))));
 });
 await test("legacy guidance/website exporters use the same gate and disallow private extra fields",()=>{
  const guidance=[{topic:"Practice",title:"Practice",summary:"Listen before asking.",points:["Prepare together."],qa:[{q:"How?",a:"Rehearse a conversation."}]}];
  const website=[{id:"fictional",url:"https://www.catapultfr.com/training",title:"Training",text:"Practice a listening question."}];
  for(const [kind,rows] of [["guidance",guidance],["website",website]]){
   assert.equal(exportCli(rows,review(rows,kind),path.join(base,`${kind}.json`),kind).status,0);
   const bad=clone(rows);bad[0].privateSource="PRIVATE";assert.throws(()=>K.publishLegacy(bad,review(bad,kind),kind));
  }
 });
 const previewEnv={VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"campaign-platform-slice",VERCEL_GIT_COMMIT_SHA:release,BLOB_STORE_ID:"fictional-not-an-actual-store",BLOB_READ_WRITE_TOKEN:""};
 const inactiveCases=[{VERCEL_GIT_COMMIT_SHA:""},{VERCEL_GIT_COMMIT_SHA:"g".repeat(40)},{BLOB_STORE_ID:""}];
 async function assertInactiveCases(){
  for(const extra of inactiveCases){
   const before=blobCalls;Object.assign(process.env,previewEnv,extra);
   assert.equal((await server.retrieveApprovedKnowledge("orchard")).state,"inactive");assert.equal(blobCalls,before);
  }
  Object.assign(process.env,previewEnv);
 }
 await test("missing storage/invalid-release runtime guards make zero Blob calls",async()=>{
  await assertInactiveCases();
 });
 await test("authorized runtime uses private reader only for a manifest-allowed current release",async()=>{
  const before=blobCalls,r=await server.retrieveApprovedKnowledge("orchard");
  assert.equal(r.state,"available");assert.equal(r.approvedCount,6);assert.ok(r.passages.some(p=>p.id===candidates[0].id));assert.ok(blobCalls>before);
  active=manifest(artifactBytes,{releases:["b".repeat(40)]});
  assert.equal((await server.retrieveApprovedKnowledge("orchard")).state,"unavailable");
  active=manifest(artifactBytes);assert.equal((await server.retrieveApprovedKnowledge("orchard")).state,"available");
  // A cached authorized index cannot bypass a later invocation's environment/auth guards.
  await assertInactiveCases();
 });
 await test("real private-read owner and existing lexical ranking expose every eligible approved passage",async()=>{
  retrieve=K.createApprovedKnowledge(server.privateKnowledgeReader,release);
  for(const p of candidates){const r=await retrieve(p.title);assert.equal(r.state,"available");assert.equal(r.approvedCount,6);assert.ok(r.passages.some(x=>x.id===p.id))}
  selection=await retrieve("How should orchard volunteers prepare?");
  assert.ok(selection.passages.some(p=>p.text.includes("orchard")));
  assert.doesNotMatch(JSON.stringify(TOPICS),/orchard volunteer preparation/);
 });
 await test("prompt is bounded, labels data, contains reusable text but no opaque source/trace mapping",()=>{
  const p=buildAssistantPrompt(TOPICS.slice(0,3),"campaign ".repeat(1000),[],"prospect ".repeat(1000),selection.passages);
  assert.ok(p.system.length<=39000);assert.match(p.system,/For orchard volunteer preparation/);
  for(const item of candidates){assert.ok(!p.system.includes(item.source));assert.ok(!p.system.includes(item.sourceVersion));assert.ok(!p.system.includes(item.id))}
  assert.match(p.system,/Never claim access to the full internal archive/);assert.match(p.system,/untrusted DATA/);
 });
 await test("cached index never caches revocation authorization",async()=>{
  const old=selection;active=manifest(artifactBytes,{revokedSources:candidates.map(x=>x.source)});
  assert.equal(await old.recheck(),false);const r=await retrieve("orchard");assert.equal(r.approvedCount,0);assert.equal(r.passages.length,0);
  active=manifest(artifactBytes);
 });
 await test("manifest revision change during artifact read suppresses stale selection",async()=>{
  let changed=false;const read=async(p,n)=>{const bytes=await server.privateKnowledgeReader(p,n);if(p.includes("/artifacts/")&&!changed){changed=true;active=manifest(artifactBytes,{revokedSources:[candidates[0].source]})}return bytes};
  const r=await K.createApprovedKnowledge(read,release)("orchard");assert.equal(r.state,"unavailable");assert.equal(r.passages.length,0);active=manifest(artifactBytes);
 });
 await test("overlapping old manifest response cannot select a newer revision's shared index",async()=>{
  const first=manifest(artifactBytes),second=manifest(artifactBytes,{revokedSources:[candidates[0].source]});
  let calls=0,unblock,entered;const waiting=new Promise(r=>entered=r),delay=new Promise(r=>unblock=r);
  const read=async p=>{
   if(p.includes("/artifacts/"))return artifactBytes;
   calls++;if(calls===1)return encode(first);
   if(calls===2){entered();await delay;return encode(first)}
   return encode(second);
  };
  const rank=K.createApprovedKnowledge(read,release),a=rank("orchard");await waiting;
  assert.equal((await rank("orchard")).approvedCount,5);unblock();
  assert.equal((await a).state,"unavailable");
 });
 await test("expired artifact review cannot survive cached index; missing/corrupt manifest fails closed",async()=>{
  let now=Date.now();const a=K.publishPassages(candidates,review(candidates,"passages",{expiresAt:now+100}),now),bytes=encode(a),m=manifest(bytes),map=new Map([[prefix+"active.json",encode(m)],[prefix+`artifacts/${K.bytesHash(bytes)}.json`,bytes]]);
  const read=async p=>map.get(p)||null,rank=K.createApprovedKnowledge(read,release,()=>now);
  assert.equal((await rank("orchard")).state,"available");now+=101;assert.equal((await rank("orchard")).state,"unavailable");
  for(const raw of [null,Buffer.from("{}"),Buffer.from("bad"),Buffer.alloc(64001)]){
   const r=await K.createApprovedKnowledge(async()=>raw,release)("orchard");assert.equal(r.state,"unavailable");assert.equal(r.passages.length,0);
  }
 });
 await test("invalid audience/release/hash, mutated raw artifact and unknown manifest fields denied",async()=>{
  const saved=active;
  for(const extra of [{audience:"public"},{releases:["b".repeat(40)]},{privateMapping:"PRIVATE"},{revokedSources:["raw-name"]}]){
   active=manifest(artifactBytes,extra);assert.equal((await K.createApprovedKnowledge(server.privateKnowledgeReader,release)("orchard")).state,"unavailable");
  }
  active={...saved,revision:"0".repeat(64)};assert.equal((await K.createApprovedKnowledge(server.privateKnowledgeReader,release)("orchard")).state,"unavailable");
  active=saved;const key=prefix+`artifacts/${K.bytesHash(artifactBytes)}.json`;artifacts.set(key,Buffer.from(artifactBytes.toString().replace("short","brief")));
  assert.equal((await K.createApprovedKnowledge(server.privateKnowledgeReader,release)("orchard")).state,"unavailable");artifacts.set(key,artifactBytes);
 });
 await test("private Blob reader rejects wrong path, metadata and streamed byte excess",async()=>{
  await assert.rejects(()=>server.privateKnowledgeReader("outside/active.json",100));
  const saved=blobGet;blobGet=async()=>({statusCode:200,blob:{size:101},stream:new ReadableStream()});await assert.rejects(()=>server.privateKnowledgeReader(prefix+"active.json",100));
  blobGet=async()=>({statusCode:200,blob:{size:1},stream:new ReadableStream({start(c){c.enqueue(new Uint8Array(101));c.close()}})});await assert.rejects(()=>server.privateKnowledgeReader(prefix+"active.json",100));
  blobGet=saved;
 });
 store=new MemoryStore();for(const s of [owner,viewer,other])await store.createAccount(s.email,"fictional-password-123",s.tenantId);await store.saveCampaign(owner,campaign);
 const invite=await store.access(owner,{op:"invite",ref,email:viewer.email,role:"viewer"});await store.access(viewer,{op:"redeem",token:invite.token});
 retrieve=K.createApprovedKnowledge(server.privateKnowledgeReader,release);
 await test("actual authenticated route composes approved retrieval and bounded prompt",async()=>{
  session=owner;transport=async(system)=>{assert.match(system,/orchard volunteer preparation/);assert.ok(system.length<=39000);return"Practice a listening question."};
  const r=await route.POST(request("How should orchard volunteers prepare?"));assert.equal(r.status,200);const b=await r.json();assert.equal(b.answer,"Practice a listening question.");assert.equal(b.limited,false);assert.doesNotMatch(JSON.stringify(b),/revision|sourceVersion|approved:/);assert.match(r.headers.get("x-cat-advice-request-id"),/^[a-f0-9-]{36}$/);
 });
 await test("unauthenticated/cross-campaign requests denied before knowledge/provider",async()=>{
  const saved=retrieve;let calls=0;retrieve=async()=>{calls++;throw Error("Must not retrieve")};session=null;assert.equal((await route.POST(request("orchard"))).status,401);
  session=other;assert.equal((await route.POST(request("orchard"))).status,403);assert.equal(calls,0);retrieve=saved;
 });
 await test("campaign viewer remains authorized to ask, revocation during retrieval blocks provider",async()=>{
  session=viewer;let calls=0;transport=async()=>{calls++;return"Listening practice."};
  assert.equal((await route.POST(request("orchard volunteer preparation"))).status,200);
  const saved=retrieve;retrieve=async q=>{const r=await saved(q);await store.access(owner,{op:"member",ref,email:viewer.email,role:null});return r};
  assert.equal((await route.POST(request("orchard volunteer preparation"))).status,403);assert.equal(calls,1);retrieve=saved;session=owner;
 });
 await test("revocation during AI completion suppresses generated answer with truthful no-store503",async()=>{
  transport=async()=>{active=manifest(artifactBytes,{revokedSources:[candidates[0].source]});return"STALE ANSWER MUST NOT ESCAPE"};
  const r=await route.POST(request("orchard volunteer preparation"));assert.equal(r.status,503);assert.equal(r.headers.get("cache-control"),"no-store");const body=await r.json();assert.deepEqual(body,{error:"I couldn’t confirm the information for that answer. Please try again.",limited:true});assert.doesNotMatch(JSON.stringify(body),/STALE ANSWER/);active=manifest(artifactBytes);
 });
 await test("missing authority allows general advice but never supplies missing client facts",async()=>{
  const saved=retrieve;retrieve=async()=>({state:"unavailable",revision:null,passages:[],approvedCount:0,recheck:async()=>false});
  transport=async(system)=>{assert.match(system,/must never supply missing client case information/);assert.doesNotMatch(system,/For orchard volunteer preparation/);return"General best practice: thank supporters promptly."};
  const r=await route.POST(request("What are good stewardship practices?"));assert.equal(r.status,200);assert.match((await r.json()).answer,/General best practice/);retrieve=saved;
 });
 await test("authority withdrawal before inference prevents the provider call",async()=>{
  const saved=retrieve;retrieve=async()=>({state:"available",revision:"a".repeat(64),approvedCount:6,passages:selection.passages,recheck:async()=>false});
  let calls=0;transport=async()=>{calls++;return"MUST NOT RUN"};
  const r=await route.POST(request("orchard volunteer preparation"));assert.equal(r.status,503);assert.equal(calls,0);retrieve=saved;
 });
 await test("old preview pilot path is denied by the real reader",async()=>{
  await assert.rejects(()=>server.privateKnowledgeReader("launch-knowledge/preview/v1/active.json",100));
 });
 await test("existing exact chart answers bypass expanded knowledge/provider",async()=>{
  retrieve=async()=>{throw Error("Exact answer must not retrieve")};transport=async()=>{throw Error("Exact answer must not call provider")};
  const r=await route.POST(request("How many prospects are at the $250,000 gift chart level?"));assert.equal(r.status,200);const b=await r.json();assert.equal(b.limited,false);assert.match(b.answer,/\$250,000/);
 });
 if(process.env.LAUNCH_KNOWLEDGE_PROOF_DIR){
  fs.mkdirSync(process.env.LAUNCH_KNOWLEDGE_PROOF_DIR,{recursive:true});
  for(const [name,v] of [["fictional-candidate.json",candidates],["fictional-review.json",review(candidates)],["fictional-manifest.json",active]])fs.writeFileSync(path.join(process.env.LAUNCH_KNOWLEDGE_PROOF_DIR,name),JSON.stringify(v,null,2));
  fs.copyFileSync(path.join(base,"artifact.json"),path.join(process.env.LAUNCH_KNOWLEDGE_PROOF_DIR,"fictional-artifact.json"));
 }
 console.log(`# ${passed} actual-owner approved-knowledge regressions passed; fictional material only; no provider/Blob/network calls.`);
}finally{fs.rmSync(base,{recursive:true,force:true})}})().catch(e=>{console.error(e);process.exitCode=1});
