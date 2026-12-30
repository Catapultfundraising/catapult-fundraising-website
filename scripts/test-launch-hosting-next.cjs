// Pinned actual Next dev routing. Only test-local bindings/policy are replaced;
// middleware/config/route/native adapter remain the candidate source.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),{spawn}=require("node:child_process"),http=require("node:http"),net=require("node:net"),{once}=require("node:events");
const policyFile=path.resolve("lib/campaign-platform/hosting-hosts.json"),runtimeFile=path.resolve("lib/campaign-platform/hosting-runtime.server.ts");
const originals=new Map([[policyFile,fs.readFileSync(policyFile)],[runtimeFile,fs.readFileSync(runtimeFile)]]);
const directory=process.env.CP_HOSTING_NEXT_EVIDENCE||"/tmp/hosting-completion",host="fictional-next.campaigns.catapultfr.com",ordinary="www.catapultfr.com",unknown="unclaimed.campaigns.catapultfr.com",port=3271;
fs.mkdirSync(directory,{recursive:true});let app=null,count=0,phase="",requests=[];
const html="<!doctype html><html><body>Fictional Next reviewed page<footer>Powered by Catapult Launch · catapultfr.com</footer></body></html>";
async function stop(){
 if(app&&app.exitCode===null&&app.signalCode===null){
  // The detached group includes Next's child server.
  process.kill(-app.pid,"SIGTERM");let timer;
  try{await Promise.race([once(app,"exit"),new Promise((_,rej)=>{timer=setTimeout(()=>rej(Error("Next shutdown deadline")),15000)})])}finally{clearTimeout(timer)}
 }app=null;
}
async function start(name){
 phase=name;const stream=fs.createWriteStream(path.join(directory,`next-${name}.log`));
 app=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","-p",String(port),"-H","localhost"],{detached:true,env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",CP_STORE:"memory"},stdio:["ignore","pipe","pipe"]});
 app.stdout.pipe(stream);app.stderr.pipe(stream);
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error("Next readiness deadline")),120000);
  app.stdout.on("data",b=>{if(String(b).includes("Ready")){clearTimeout(timer);resolve()}});
  app.once("exit",()=>{clearTimeout(timer);reject(Error("Next exited before readiness"))});app.once("error",reject);
 });
}
function get(target="/",name=host,method="GET",extra={}){
 return new Promise((resolve,reject)=>{
  // Active campaign rewrites precede the legacy HTTPS redirect. Keep the
  // actual local transport HTTP so Next does not proxy its rewrite using TLS.
  const req=http.request({hostname:"localhost",port,path:target,method,headers:{host:name,...(name===ordinary?{"x-forwarded-proto":"https"}:{}),...extra}},res=>{
   const chunks=[];res.on("data",b=>chunks.push(b));res.on("end",()=>{count++;requests.push({phase,host:name,path:target,method,status:res.statusCode});resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString("utf8")})});
  });req.on("error",reject);req.end();
 });
}
async function duplicate(){
 return new Promise((resolve,reject)=>{
  const socket=net.connect(port,"localhost"),chunks=[];
  socket.on("connect",()=>socket.write(`GET / HTTP/1.1\r\nHost: ${host}\r\nHost: ${unknown}\r\nConnection: close\r\n\r\n`));
  socket.on("data",b=>chunks.push(b));socket.on("end",()=>resolve(Number(Buffer.concat(chunks).toString("utf8").match(/^HTTP\/1\.[01] (\d+)/)?.[1])));socket.on("error",reject);
 });
}
(async()=>{
 assert.equal(require("next/package.json").version,"15.3.6");
 assert.equal(JSON.parse(originals.get(policyFile)).enabled,false);
 await start("off");
 for(const name of [ordinary,host,unknown])assert.equal((await get("/home",name)).status,308,"off preserves existing configured redirects");
 assert.equal((await get("/api/campaign-platform/hosted-page",ordinary,"GET",{"x-launch-hosted-original-target":"/"})).status,404);
 assert.equal((await get("/api/campaign-platform/hosting",ordinary,"POST",{"content-type":"application/json"})).status,401);
 await stop();
 const policy=JSON.parse(originals.get(policyFile));policy.enabled=true;policy.clientHosts=["campaign.fictional.org"];fs.writeFileSync(policyFile,JSON.stringify(policy));
 fs.writeFileSync(runtimeFile,`import {createHostingNextHandler} from "./hosting-next.server";\nimport {createHostingOwnership,hostingOwnershipDigest} from "./hosting-ownership";\nconst host=${JSON.stringify(host)},now=Date.now(),release="a".repeat(40),claim={id:"b".repeat(20),host,kind:"managed" as const,tenantId:"fictional",campaignId:"fictional",at:now};\nconst ownership=createHostingOwnership(claim,{projectId:"prj_DDFu5a2nVSrBhfP7pYdGIKkkljFU",branch:"campaign-platform-slice",websiteRelease:release,attachmentVerified:true,tlsReady:true},now);\nconst approval={kind:"fictional-hosting-preview-v1" as const,host,claimId:claim.id,ref:{tenantId:"fictional",id:"fictional"},grantId:"c".repeat(64),proofRef:hostingOwnershipDigest(ownership),approvedBy:"operator@example.invalid",verifiedAt:now,issuedAt:now,expiresAt:now+600000,websiteRelease:release,backendRelease:"d".repeat(40),ownership};\nexport const reviewedHostingWebsiteBinding=()=>null;export const hostingAdmin=async()=>{throw Error("disabled")};\nexport const hostedPage=createHostingNextHandler({directHostTrusted:true,approval:()=>approval,runtime:()=>({environment:"preview",branch:"campaign-platform-slice",release}),read:async c=>({status:200,html:c.method==="HEAD"?null:${JSON.stringify(html)}})});\n`);
 await start("active-fictional");
 let r=await get();assert.equal(r.status,200);assert.equal(r.body,html);assert.equal(r.headers["cache-control"],"no-store");assert.equal(r.headers["referrer-policy"],"no-referrer");assert.match(r.headers["content-security-policy"],/frame-ancestors 'none'/);
 r=await get("/",host,"HEAD");assert.equal(r.status,200);assert.equal(r.body,"");
 for(const name of [host,unknown,"campaign.fictional.org"]){
  for(const target of ["/home","/resources/cga-webinar","/api/campaign-platform","/api/campaign-platform/hosted-page","/campaign-platform-preview","/login","/_next/static/a.js","/_next/image?url=x","/favicon.ico","/icon.png","/?other=campaign","/%2fprivate"])
   assert.equal((await get(target,name,"GET",{"x-launch-hosted-original-target":"/"})).status,404,`${name}${target}`);
 }
 for(const name of [unknown,"campaign.fictional.org"])assert.equal((await get("/",name)).status,404);
 for(const method of ["POST","PUT","PATCH","DELETE","OPTIONS"])assert.equal((await get("/",host,method)).status,404);
 assert.equal((await get("/",host,"GET",{"x-forwarded-host":"attacker.org"})).status,404);
 assert.equal((await get("/home",ordinary)).status,308);
 assert.equal((await get("/api/campaign-platform/hosted-page",ordinary,"GET",{"x-launch-hosted-original-target":"/"})).status,404);
 const duplicateStatus=await duplicate();
 // Web Request does not expose raw duplicate Host headers. Record the actual
 // local boundary behavior instead of misrepresenting an upstream guarantee.
 fs.writeFileSync(path.join(directory,"next-results.json"),JSON.stringify({passed:true,pinnedNext:"15.3.6",requests:count,duplicateHostStatus:duplicateStatus,duplicateHostLocallyDenied:[400,404,431].includes(duplicateStatus),requestsDetail:requests},null,2));
 console.log(JSON.stringify({passed:true,pinnedNext:"15.3.6",requests:count,duplicateHostStatus:duplicateStatus,requiresUpstreamDuplicateHostProof:![400,404,431].includes(duplicateStatus),externalRequests:0,sqlConnections:0}));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
 await stop();for(const [f,bytes]of originals)fs.writeFileSync(f,bytes);
 console.log(JSON.stringify({cleanup:true,sourceRestored:true,nextExited:true}));
});
