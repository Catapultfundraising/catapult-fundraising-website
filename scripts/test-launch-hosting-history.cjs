// Pure exact-parser regression; no database, process.env configuration, HTTP or engine.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
const root=process.cwd(),file=path.join(root,"lib/campaign-platform/hosting-authority.ts");
const original=Module._load;
Module._load=function(n,p,main){if(n==="server-only")return{};return original.call(this,n,p,main)};
for(const ext of[".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
global.fetch=async()=>{throw Error("HTTP forbidden")};
let api;
if(process.argv[2]){
 const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));
 m._compile(ts.transpileModule(fs.readFileSync(process.argv[2],"utf8"),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,file);api=m.exports;
}else api=require(file);
const {parseHostingRegistry,emptyHostingRegistry}=api,at=1800000000000,id="a".repeat(20),by="fictional@example.invalid";
const receipt=(op,n,time)=>({requestId:String(n).repeat(64),digest:"d".repeat(64),claimId:id,op,by,at:time});
const claim=()=>({id,host:"fictional-host.campaigns.catapultfr.com",kind:"managed",tenantId:"hostinga",campaignId:"hostingfixture",by,at,state:"claimed",verification:null,grant:null,pointer:null,withdrawal:null});
const claimed=()=>({...emptyHostingRegistry(),revision:1,claims:[claim()],receipts:[receipt("claim",1,at)]});
function published(){
 const r=claimed(),c=r.claims[0];c.state="published";c.verification={proofRef:"c".repeat(64),by,at:at+1};
 c.grant={id:"e".repeat(64),issuedAt:at+1,expiresAt:at+1200000,websiteRelease:"a".repeat(40),backendRelease:"b".repeat(40)};
 c.pointer={snapshotId:"f".repeat(20),sha256:"a".repeat(64),sourceDigest:"b".repeat(64),publishedAt:at+2};
 r.receipts.push(receipt("publish",2,at+2));r.revision=2;return r;
}
const parse=r=>parseHostingRegistry(JSON.stringify(r)),bad=r=>assert.throws(()=>parse(r),e=>e.code==="unavailable");
let checks=0;const pass=name=>console.log(JSON.stringify({pass:++checks,name}));
assert.deepEqual(parse(claimed()),claimed());assert.deepEqual(parse(published()),published());pass("valid claimed and single-publish histories retain exact data");
const historyHole=claimed();historyHole.receipts.push(receipt("publish",2,at+2));historyHole.revision=2;
let rejectsClaimed=false;try{parse(historyHole)}catch(e){assert.equal(e.code,"unavailable");rejectsClaimed=true}
const timeHole=published();timeHole.claims[0].pointer.publishedAt=at+3;
let rejectsTime=false;try{parse(timeHole)}catch(e){assert.equal(e.code,"unavailable");rejectsTime=true}
console.log(JSON.stringify({probe:"two-reviewed-holes",rejectsClaimed,rejectsTime}));
assert.equal(rejectsClaimed,true,"claimed history containing publish receipt must refuse");assert.equal(rejectsTime,true,"pointer timestamp must equal final publish receipt");
pass("both independently reviewed semantic holes reject");
for(const delta of[-1,1,100]){const r=published();r.claims[0].pointer.publishedAt+=delta;bad(r)}
pass("earlier/later pointer times reject instead of merely passing epoch/range checks");
const multi=published();multi.receipts.push(receipt("publish",3,at+4));multi.revision=3;multi.claims[0].pointer.publishedAt=at+4;assert.deepEqual(parse(multi),multi);
const stale=structuredClone(multi);stale.claims[0].pointer.publishedAt=at+2;bad(stale);
const equalTimes=structuredClone(multi);equalTimes.receipts[2].at=at+2;equalTimes.claims[0].pointer.publishedAt=at+2;assert.deepEqual(parse(equalTimes),equalTimes);
pass("multiple legitimate publications/equal clock ticks remain valid; stale earlier publication pointer rejects");
const terminal=published(),c=terminal.claims[0];c.state="withdrawn";c.pointer=null;c.grant=null;c.verification=null;c.withdrawal={by,at:at+5,reason:"Fictional terminal closure"};
terminal.receipts.push(receipt("withdraw",3,at+5));terminal.revision=3;assert.deepEqual(parse(terminal),terminal);
const neverPublished=claimed(),n=neverPublished.claims[0];n.state="withdrawn";n.withdrawal={by,at:at+5,reason:"Close unused claim"};neverPublished.receipts.push(receipt("withdraw",2,at+5));neverPublished.revision=2;assert.deepEqual(parse(neverPublished),neverPublished);
pass("terminal histories with or without prior publication remain valid and unchanged");
const other=published();other.claims.push({...claim(),id:"b".repeat(20),host:"another-host.campaigns.catapultfr.com"});other.receipts.splice(1,0,{...receipt("claim",4,at),claimId:"b".repeat(20)});other.revision=3;assert.deepEqual(parse(other),other);
pass("interleaved other-claim receipts do not change the per-claim final-publication comparison");
assert.equal(JSON.stringify(claimed()).includes("publishedAt"),false);
console.log(JSON.stringify({passed:true,checks,httpRequests:0,sqlConnections:0,runtimeConfigurationReads:0}));
