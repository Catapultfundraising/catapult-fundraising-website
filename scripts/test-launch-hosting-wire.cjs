// Actual website sender/facade and backend receiver/owners; fictional memory only.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript"),crypto=require("node:crypto");
const web=process.cwd(),back=process.env.CP_BACKEND_FIXTURE_ROOT;if(!back)throw Error("Set CP_BACKEND_FIXTURE_ROOT to the exact combined backend source");
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
let session=null,store,backRuntime,publicRuntime,webRuntime,webBinding,backendBinding,now=Date.now(),calls=0,ports=0;
const load=Module._load,backendModule=path.join(back,"lib/campaign-platform/hosting-runtime.server.ts");
Module._load=function(n,p,main){
 const b=p?.filename.startsWith(back);
 if(n==="server-only")return {};
 if(b&&n==="next/server")n=require.resolve(n,{paths:[web]});
 if(b&&n==="@/lib/db")return {getDb:()=>({kind:"memory"})};
 if(b&&n==="@/lib/db/mssql")return {q:()=>{throw Error("SQL forbidden")},qOnce:()=>{throw Error("SQL forbidden")}};
 if(n==="@/lib/campaign-platform/server")return {currentSession:async()=>session,getStore:async()=>store};
 if(n==="@/lib/campaign-platform/hosting-runtime.server")return b?{
  runHostedPage:command=>publicRuntime(command,{approval:()=>backendBinding?.approval??null,runtime:backRuntime,now:()=>now,port:async()=>({...cp.accessPort,close:async()=>{}})}),
  runHostingAdmin:(actor,command)=>realRuntime.runHostingAdmin(actor,command,{binding:()=>backendBinding,runtime:backRuntime,now:()=>now,port:async()=>{ports++;return {...cp.accessPort,close:async()=>{}}}}),
 }:{
  reviewedHostingWebsiteBinding:()=>webBinding,
  hostingAdmin:(actor,command)=>realWeb.hostingBackendCall("campaignHosting",command,actor,webOptions),
 };
 if(n.startsWith("@/"))n=path.join(b?back:web,n.slice(2));
 return load.call(this,n,p,main);
};
const cp=require(path.join(back,"lib/campaignPlatform.ts")),realRuntime=require(backendModule);
publicRuntime=require(path.join(back,"lib/campaign-platform/hosting-public.server.ts")).runHostingPublic;
const {CampaignAccess,hostingRegistryRef}=require(path.join(back,"lib/campaign-platform/access-model.ts"));
const {CampaignServices,servicesId}=require(path.join(back,"lib/campaign-platform/services-model.ts"));
const {CampaignHosting,emptyHostingRegistry}=require(path.join(back,"lib/campaign-platform/hosting-authority.ts"));
const {createHostingOwnership,hostingOwnershipDigest}=require(path.join(back,"lib/campaign-platform/hosting-ownership.ts"));
const {websiteSourceDigest}=require(path.join(back,"lib/campaign-platform/website-review.ts"));
const realWeb=require(path.join(web,"lib/campaign-platform/hosting-runtime.server.ts"));
const backendPost=require(path.join(back,"app/api/campaign-platform/route.ts")).POST;
const facade=require(path.join(web,"app/api/campaign-platform/hosting/route.ts")).POST;
const actor={email:"hosting@example.invalid",tenantId:"hostingfixture"},ref={tenantId:actor.tenantId,id:"hostingfixture"};
const host="fictional-wire.campaigns.catapultfr.com",release="a".repeat(40),backendRelease="b".repeat(40),id=()=>crypto.randomBytes(32).toString("hex");
backRuntime=()=>({environment:"preview",branch:"feat/campaign-platform-store",release:backendRelease});
webRuntime=()=>({environment:"preview",branch:"campaign-platform-slice",release});
process.env.PORTAL_WRITE_SECRET="fictional-hosting-wire-only-secret";
const url="https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app/api/campaign-platform";
const webOptions={binding:()=>webBinding,runtime:webRuntime,now:()=>now,fetch:async(u,init)=>{
 assert.equal(String(u),url);assert.equal(init.redirect,"manual");assert.equal(init.cache,"no-store");
 const body=JSON.parse(init.body);assert.deepEqual(Object.keys(body).sort(),body.action==="campaignHosting"?["action","actor","command"]:["action","command"]);
 calls++;return backendPost(new Request(u,init));
}};
const request=body=>new Request("https://app.invalid/api/campaign-platform/hosting",{method:"POST",headers:{"content-type":"application/json",origin:"https://app.invalid"},body:JSON.stringify(body)});
const command=(op,more={})=>({op,ref,...more});
(async()=>{
 await assert.rejects(()=>realRuntime.runHostingAdmin(actor,command("list")),/not enabled/);
 assert.equal((await realRuntime.runHostedPage({host,path:"/",method:"GET"})).status,404);
 assert.equal((await realWeb.hostedPage(new Request(`https://${host}/`,{headers:{host}}))).status,404);
 assert.equal((await facade(request(command("list")))).status,401);
 const unauthorized=await backendPost(new Request(url,{method:"POST",body:"{}"}));assert.equal(unauthorized.status,401);
 await cp.createAccount(actor.email,"fictional-password",actor.tenantId);
 const access=new CampaignAccess(cp.accessPort,()=>now),services=new CampaignServices(access,cp.accessPort,()=>now);
 await access.save(actor,ref,"Fictional",JSON.stringify({id:ref.id,name:"Fictional",goal:100000,info:{private:"PRIVATE-CANARY"}}));
 const WebAccessError=require(path.join(web,"lib/campaign-platform/access-model.ts")).AccessError;
 store={getCampaign:async(s,c,t)=>{
  try{const x=await access.read(s,{id:c,tenantId:t});return {...JSON.parse(x.body),access:{role:x.role}}}
  catch(error){throw new WebAccessError(error.code??"unavailable","Campaign access refused.")}
 }};
 session=actor;
 let out=await facade(request(command("list")));assert.equal(out.status,200);assert.equal((await out.json()).enabled,false);
 const current=await access.read(actor,ref),html="<!doctype html><html><body>Fictional public story<footer>Powered by Catapult Launch · catapultfr.com</footer></body></html>",hash=crypto.createHash("sha256").update(html).digest("hex");
 const snap=await services.reviewWebsiteSnapshot(actor,{op:"reviewWebsiteSnapshot",ref,sourceDigest:websiteSourceDigest(current.body),artifact:{renderer:"launch-website-v1",html,sha256:hash,bytes:Buffer.byteLength(html)},requestId:id(),expectedRevision:0,confirmed:true});
 const x=await access.read(actor,ref),service=await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)});
 await cp.accessPort.commit({actor,ref,expected:x.raw,expectedBody:x.body,services:{expected:service,next:service},hosting:{expected:null,next:JSON.stringify(emptyHostingRegistry())}});
 const claim=await new CampaignHosting(access,cp.accessPort,()=>now).execute(actor,{op:"claim",ref,kind:"managed",value:"fictional-wire",requestId:id(),expectedRevision:0});
 const row=JSON.parse(await cp.accessPort.read(hostingRegistryRef)).claims[0],ownership=createHostingOwnership(row,{projectId:"prj_DDFu5a2nVSrBhfP7pYdGIKkkljFU",websiteRelease:release,attachmentVerified:true,tlsReady:true,branch:"campaign-platform-slice"},now);
 const approval={kind:"fictional-hosting-preview-v1",host,claimId:claim.claimId,ref,grantId:id(),ownership,proofRef:hostingOwnershipDigest(ownership),approvedBy:actor.email,verifiedAt:now,issuedAt:now,expiresAt:now+600000,websiteRelease:release,backendRelease};
 const scope={kind:"launch-hosting-admin-preview-v1",actor,ref,host,issuedAt:now,expiresAt:now+600000,websiteRelease:release,backendRelease};
 backendBinding={scope,approval,readTarget:{},writeTarget:{}};webBinding={scope,approval,backendUrl:url};
 const validScope=require(path.join(back,"lib/campaign-platform/hosting-admin-policy.ts")).hostingAdminScopeValid;
 assert.equal(validScope(scope,"backend",backRuntime(),now),true);
 assert.equal(validScope({...scope,websiteRelease:[release]},"backend",backRuntime(),now),false);
 assert.equal(validScope({...scope,expiresAt:now+1200001},"backend",backRuntime(),now),false);
 const count=ports;await assert.rejects(()=>realRuntime.runHostingAdmin(actor,{op:"list",ref:{tenantId:"other",id:"other"}},{binding:()=>backendBinding,runtime:backRuntime,now:()=>now,port:async()=>{ports++;throw Error("must not construct")}}),e=>e.code==="denied");assert.equal(ports,count);
 out=await facade(request(command("list")));assert.equal(out.status,200);let history=await out.json();assert.equal(history.claims[0].host,host);
 const publish=command("publish",{host,claimId:claim.claimId,snapshotId:snap.id,sha256:hash,sourceDigest:websiteSourceDigest(current.body),requestId:id(),expectedRevision:history.revision});
 out=await facade(request(publish));assert.equal(out.status,200,JSON.stringify(await out.clone().json()));
 const page=await realWeb.hostingBackendCall("campaignHostedPage",{host,path:"/",method:"GET"},undefined,webOptions);assert.equal(page.status,200);assert.equal(page.html,html);assert.doesNotMatch(JSON.stringify(page),/PRIVATE-CANARY/);
 // Reservation does not need a fabricated ownership/publication grant.
 const priorWeb=webBinding,priorBack=backendBinding,newHost="fictional-reservation.campaigns.catapultfr.com";
 backendBinding={...priorBack,scope:{...scope,host:newHost},approval:null};webBinding={...priorWeb,scope:{...scope,host:newHost},approval:null};
 const rev=JSON.parse(await cp.accessPort.read(hostingRegistryRef)).revision;
 out=await facade(request(command("claim",{kind:"managed",value:"fictional-reservation",requestId:id(),expectedRevision:rev})));assert.equal(out.status,200);
 backendBinding=priorBack;webBinding=priorWeb;
 const bad=await backendPost(new Request(url,{method:"POST",headers:{authorization:`Bearer ${process.env.PORTAL_WRITE_SECRET}`,"content-type":"application/json"},body:JSON.stringify({action:"campaignHostedPage",command:{host,path:"/",method:"GET"},tenantId:actor.tenantId})}));assert.equal(bad.status,400);
 const expired=now;now=approval.expiresAt;
 const priorCalls=calls;await assert.rejects(()=>realWeb.hostingBackendCall("campaignHostedPage",{host,path:"/",method:"GET"},undefined,webOptions),e=>e.code==="unavailable");assert.equal(calls,priorCalls);now=expired;
 await assert.rejects(()=>realWeb.hostingBackendCall("campaignHostedPage",{host,path:"/",method:"GET"},undefined,{...webOptions,fetch:async()=>{now=approval.expiresAt;return new Response(JSON.stringify({status:200,html}),{headers:{"content-type":"application/json"}})}}),e=>e.code==="unavailable");now=expired;
 const oldSession=session;session={...actor,tenantId:"unauthorized"};assert.equal((await facade(request(command("list")))).status,403);session=oldSession;
 console.log(JSON.stringify({passed:true,composedBackendCalls:calls,groups:6,externalCalls:0,sqlConnections:0,proof:"actual facade/sender/receiver with injected fictional binding and actual memory ACL/hosting owners"}));
})().catch(e=>{console.error(e);process.exitCode=1});
