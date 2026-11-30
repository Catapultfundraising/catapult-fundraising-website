// Fictional private store only; no network/provider/configuration mutation.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,f);
const original=Module._load;
Module._load=function(n,p,i){if(n==="server-only"||n==="@vercel/blob")return {};return original.call(this,n.startsWith("@/")?path.join(process.cwd(),n.slice(2)):n,p,i);};
const D=require("../lib/dashboard-cat/documents.ts"),S=require("../lib/dashboard-cat/documents-store.server.ts");
const A=require("../lib/dashboard-cat/production-documents.server.ts"),{productionDocumentImportRoute}=require("../lib/dashboard-cat/production-documents-import.server.ts");
const {documentImportRoute}=require("../lib/dashboard-cat/documents-import.server.ts"),{NextRequest}=require("next/server");
const realNow=Date.now;let clock=realNow();Date.now=()=>clock;
const iso=n=>new Date(n).toISOString(),enc=x=>Buffer.from(JSON.stringify(x));
const data=new Map(),writes=[],reads=[];let serial=0,readHook=null,writeHook=null;
const store={
 read:async(p)=>{reads.push(p);if(readHook)await readHook(p);return data.get(p)??null;},
 write:async(p,b,expected)=>{
  if(writeHook)await writeHook(p);
  const old=data.get(p);
  if(old?expected!==old.etag:expected!==null)throw Error("CAS");
  if(old&&expected===null)throw Error("immutable");
  data.set(p,{bytes:Buffer.from(b),etag:`"canonical-${++serial}"`});writes.push({p,expected});
 }
};
const activation={activationId:"90000000-0000-4000-8000-000000000001",windowStart:iso(clock-60000),windowEnd:iso(clock+30*60000),clients:{}},fixtures={};
process.env.PORTAL_WRITE_SECRET="ZZTEST-production-cat-service-secret";
process.env.EMPLOYEE_CAT_DOCUMENTS_PRODUCTION_ENABLED="1";
const configure=x=>process.env.EMPLOYEE_CAT_DOCUMENTS_PRODUCTION_ACTIVATION=JSON.stringify(x);
function fixture(c,i){
 const generation=`80000000-0000-4000-8000-${String(i+1).padStart(12,"0")}`;
 const snapshot={client:c,generation,sourceId:"case",chunks:[{id:"p1",locator:"ZZTEST paragraph1",text:`ZZTEST ${c.toUpperCase()} private case evidence.`}]};
 const manifest={client:c,generation,verifiedAt:iso(clock),warnings:[],sources:[{id:"case",kind:"case",title:`ZZTEST ${c.toUpperCase()} case`,documentDate:"2026-01-01",label:"working",preferred:true,sourceSha256:S.digest("ZZTEST original "+c),payloadSha256:S.digest(enc(snapshot)),version:"ZZTEST v1",identity:{origin:"sharepoint",driveId:D.SOURCE_DRIVE,itemId:"ZZTEST_"+c,ancestry:[D.SOURCE_ROOTS[c]],modifiedAt:iso(clock)}}]};
 return {snapshot,manifest};
}
for(const [i,c] of D.DOC_CLIENTS.entries()){
 fixtures[c]=fixture(c,i);activation.clients[c]={generation:fixtures[c].manifest.generation,manifestSha256:S.digest(enc(fixtures[c].manifest))};
}
configure(activation);
const route=productionDocumentImportRoute(store),preview=documentImportRoute(store);
const req=(b,auth=true)=>new NextRequest("https://fictional.test/api/employee-cat-production-source-import",{method:"POST",headers:{"content-type":"application/json",...(auth?{authorization:`Bearer ${process.env.PORTAL_WRITE_SECRET}`}:{})},body:JSON.stringify(b)});
const post=async(b,auth=true)=>{const r=await route.POST(req(b,auth));return {status:r.status,body:await r.json()};};
async function seed(c){
 const f=fixtures[c],generation=f.manifest.generation;
 assert.equal((await post({action:"prepare",client:c,generation,manifest:f.manifest,expectedPointer:null})).status,200);
 assert.equal((await post({action:"publish",client:c,generation})).status,409,"missing payload cannot publish");
 assert.equal((await post({action:"putChunks",client:c,generation,sourceId:"case",snapshot:f.snapshot})).status,200);
 assert.equal((await post({action:"publish",client:c,generation})).status,200);
}
const fingerprint=()=>JSON.stringify(Array.from(data,([p,v])=>[p,S.digest(v.bytes),v.etag]));
(async()=>{
 process.env.VERCEL_ENV="production";process.env.VERCEL_GIT_COMMIT_REF="main";
 const noReads=reads.length;
 assert.equal((await post({action:"seal"},false)).status,403);assert.equal(reads.length,noReads,"auth before store/body work");
 let r=await preview.POST(req({action:"status",client:"jag"}));assert.equal(r.status,403,"Preview ingress unchanged/production denied");
 process.env.VERCEL_ENV="preview";assert.equal((await post({action:"status"})).status,403);process.env.VERCEL_ENV="production";
 delete process.env.EMPLOYEE_CAT_DOCUMENTS_PRODUCTION_ENABLED;
 assert.equal((await post({action:"status"})).status,403);assert.equal(await S.currentSources("jag",store),null);
 process.env.EMPLOYEE_CAT_DOCUMENTS_PRODUCTION_ENABLED="1";
 for(const bad of [
  {...activation,windowStart:"2026-02-30T00:00:00.000Z"},
  {...activation,windowStart:"2026-01-01T00:00:00Z"},
  {...activation,windowStart:"2026-01-01T00:00:00.000+00:00"},
  {...activation,windowStart:activation.windowEnd,windowEnd:activation.windowStart},
  {...activation,windowEnd:iso(Date.parse(activation.windowStart)+3600001)},
  {...activation,windowStart:"0000-01-01T00:00:00.000Z",windowEnd:"0000-01-01T00:30:00.000Z"},
  {...activation,clients:{jag:activation.clients.jag}},
  {...activation,lane:"employee-preview"}
 ]){configure(bad);assert.equal(A.productionActivation(),null);assert.equal((await post({action:"status"})).status,403);}
 configure({...activation,windowStart:iso(clock+60000),windowEnd:iso(clock+120000)});
 assert.ok(A.productionActivation());assert.equal((await post({action:"seal"})).status,403,"future-start writes denied");
 assert.equal((await post({action:"status"})).status,200,"future-start status is read-only");
 configure(activation);
 assert.equal((await post({action:"seal"})).status,409,"all six required");assert.equal(await S.currentSources("jag",store),null);
 const f=fixtures.jag;
 const bad=structuredClone(f.manifest);bad.sources[0].title="ZZTEST swapped title";
 assert.equal((await post({action:"prepare",client:"jag",generation:f.manifest.generation,manifest:bad,expectedPointer:null})).status,400);
 assert.equal((await post({action:"prepare",client:"jag",generation:f.manifest.generation,manifest:f.manifest,expectedPointer:"0".repeat(64)})).status,400);
 for(const c of D.DOC_CLIENTS)await seed(c);
 assert.equal(await S.currentSources("jag",store),null,"even all six pointers do not enable reads before seal");
 assert.ok(writes.every(w=>w.p.startsWith("employee-cat-sources/production-held/")));
 const payloadPath=S.sourcePath("imas",fixtures.imas.manifest.generation,"case"),savedPayload=data.get(payloadPath);
 data.set(payloadPath,{...savedPayload,bytes:enc({wrong:"ZZTEST corruption"})});
 assert.equal((await post({action:"seal"})).status,409,"seal verifies all six actual payload hashes, not only headers");
 assert.equal(await S.currentSources("jag",store),null);data.set(payloadPath,savedPayload);
 // Last async admission gate succeeds, but timestamp creation lands exactly
 // on windowEnd. Refuse before immutable write, leaving a valid retry possible.
 const boundaryState=fingerprint();let sealReads=0;
 readHook=async p=>{
  if(p===A.productionSealPath(activation)&&++sealReads===2){
   let ticks=0;
   Date.now=()=>++ticks<=2?clock:Date.parse(activation.windowEnd);
  }
 };
 assert.equal((await post({action:"seal"})).status,409);
 assert.equal(sealReads,2);assert.equal(fingerprint(),boundaryState);
 assert.equal(data.has(A.productionSealPath(activation)),false,"boundary must not lock activation with invalid immutable seal");
 Date.now=()=>clock;readHook=null;
 // Deadline crosses during verification: no seal can be admitted afterward.
 const beforeDeadline=fingerprint(),start=clock;
 readHook=async p=>{if(p===payloadPath)clock=start+40001;};
 assert.equal((await post({action:"seal"})).status,409);assert.equal(fingerprint(),beforeDeadline);
 readHook=null;clock=start;
 // Pointer changes between full verification and final read are caught.
 const pp=S.pointerPath("jag"),savedPointer=data.get(pp);let hits=0;
 readHook=async p=>{if(p===pp&&++hits===2)data.set(pp,{...savedPointer,bytes:enc({client:"jag",generation:f.manifest.generation,manifestSha256:"0".repeat(64)})});};
 assert.equal((await post({action:"seal"})).status,409);readHook=null;data.set(pp,savedPointer);
 // Actual immutable-store CAS blocks a pre-seal request that resumes late.
 // Pause a valid duplicate payload mutation after its final admission check.
 const latePath=S.sourcePath("jag",f.manifest.generation,"case");let resume,started;
 const waiting=new Promise(resolve=>started=resolve),release=new Promise(resolve=>resume=resolve);
 writeHook=async p=>{if(p===latePath){started();await release;}};
 const late=post({action:"putChunks",client:"jag",generation:f.manifest.generation,sourceId:"case",snapshot:f.snapshot});
 await waiting;
 const sealed=await post({action:"seal"});assert.equal(sealed.status,200,"valid retry before expiry seals after rejected creation boundary");
 const sealedState=fingerprint();resume();assert.equal((await late).status,409);writeHook=null;
 assert.equal(fingerprint(),sealedState,"pre-seal mutation cannot overwrite immutable same-allowlist state");
 const sealPath=A.productionSealPath(activation),seal=data.get(sealPath);
 assert.ok(A.validProductionSeal(seal.bytes,activation));
 assert.ok(await S.currentSources("jag",store));assert.ok(await S.currentSources("imas",store));
 const jag=await S.currentSources("jag",store);assert.ok(await S.stillCurrent("jag",jag,store));
 assert.equal((await post({action:"seal"})).status,403,"seal permanently closes mutation for activation");
 assert.equal((await post({action:"publish",client:"jag",generation:f.manifest.generation})).status,403);
 r=await post({action:"status"});assert.equal(r.status,200);assert.equal(r.body.sealed,true);
 assert.doesNotMatch(JSON.stringify(r.body),/ZZTEST|chunks|text|title/,"status is text-free");
 // Window expiry is NOT runtime read expiry after a valid seal.
 clock=Date.parse(activation.windowEnd)+1;
 assert.ok(A.productionActivation());assert.ok(await S.currentSources("jag",store));
 r=await post({action:"status"});assert.equal(r.status,200);assert.equal(r.body.windowOpen,false);assert.equal(r.body.sealed,true);
 assert.equal((await post({action:"seal"})).status,403);
 const parsedSeal=JSON.parse(seal.bytes);
 for(const sealedAt of [activation.windowEnd,iso(Date.parse(activation.windowStart)-1),"2026-02-30T00:00:00.000Z"]){
  assert.equal(A.validProductionSeal(enc({...parsedSeal,sealedAt}),activation),false);
 }
 assert.equal(A.validProductionSeal(enc({...parsedSeal,allowlistSha256:"0".repeat(64)}),activation),false);
 data.set(sealPath,{...seal,bytes:enc({...parsedSeal,allowlistSha256:"0".repeat(64)})});
 assert.equal(await S.currentSources("jag",store),null);assert.equal(await S.stillCurrent("jag",jag,store),false);data.set(sealPath,seal);
 // An unexpected active pointer cannot silently substitute another generation.
 data.set(pp,{...savedPointer,bytes:enc({client:"jag",generation:f.manifest.generation,manifestSha256:"0".repeat(64)})});
 await assert.rejects(()=>S.currentSources("jag",store),/document_activation/);data.set(pp,savedPointer);
 // Preview lane does not observe production pointer/seal and importer unchanged.
 process.env.VERCEL_ENV="preview";process.env.VERCEL_GIT_COMMIT_REF="feat/employee-dashboard-cat";
 assert.equal(await S.currentSources("jag",store),null);
 const pstatus=await preview.POST(req({action:"status",client:"jag"}));assert.equal(pstatus.status,200);assert.equal((await pstatus.json()).generation,null);
 process.env.VERCEL_ENV="development";assert.equal(await S.currentSources("jag",store),null);
 console.log("PASS production: exact six-client allowlist; auth/env/flag/window/ISO gates; immutable production namespace and pointer-last CAS; reads off before seal; all-six payload verification and generation race/deadline refusal; durable seal closes mutations including pre-seal overlap; status after expiry; sealed reads survive expiry; tamper/current-source fence; unchanged Preview importer/lane isolation. No provider/network/real corpus writes.");
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>Date.now=realNow);
