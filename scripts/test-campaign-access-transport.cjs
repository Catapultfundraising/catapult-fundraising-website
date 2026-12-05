// Actual website EngageStore -> actual Engage POST -> shared service -> actual memory adapter.
// Set CP_BACKEND_FIXTURE_ROOT to the exact backend checkout/archive; no real network or recipients.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript"),Module=require("node:module");
const backend=process.env.CP_BACKEND_FIXTURE_ROOT;
if(!backend)throw Error("Set CP_BACKEND_FIXTURE_ROOT to the reviewed Catapult-Calling source.");
const web=process.cwd(),original=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,resolveJsonModule:true}}).outputText,f);
let session=null,store;
Module._load=function(n,p,main){
 if(n==="server-only")return {};
 if(n==="next/server")n=require.resolve("next/server",{paths:[web]});
 const fromBackend=p?.filename.startsWith(backend);
 if(fromBackend&&n==="@/lib/db")return {getDb:()=>({kind:"memory"})};
 if(fromBackend&&n==="@/lib/db/mssql")return {q:()=>{throw Error("Unexpected SQL");},qOnce:()=>{throw Error("Unexpected SQL");}};
 if(n==="@/lib/campaign-platform/server")return {getStore:async()=>store,currentSession:async()=>session};
 if(n.startsWith("@/"))n=path.join(fromBackend?backend:web,n.slice(2));
 return original.call(this,n,p,main);
};
process.env.PORTAL_WRITE_SECRET="fictional-offline-transport-only-secret";
process.env.ENGAGE_CAMPAIGN_URL="https://backend.example.invalid/api/campaign-platform";
delete process.env.OPENAI_API_KEY;delete process.env.openai_api_key;
const backendPost=require(path.join(backend,"app/api/campaign-platform/route.ts")).POST;
const {EngageStore}=require(path.join(web,"lib/campaign-platform/engage-store.ts"));
const {aclId}=require(path.join(web,"lib/campaign-platform/access-model.ts"));
store=new EngageStore();
const transports=[];
global.fetch=async(url,init)=>{
 assert.equal(url,process.env.ENGAGE_CAMPAIGN_URL,"No real network");
 const body=JSON.parse(init.body);transports.push(body);
 return backendPost(new Request(url,init));
};
const campaigns=require(path.join(web,"app/api/campaign-platform/campaigns/route.ts"));
const access=require(path.join(web,"app/api/campaign-platform/access/route.ts"));
const assistant=require(path.join(web,"app/api/campaign-platform/assistant/route.ts"));
const req=(body,route="campaigns",origin)=>new Request(`https://website.example.invalid/api/campaign-platform/${route}`,{method:"POST",headers:{"content-type":"application/json",...(origin?{origin}:{})},body:JSON.stringify(body)});
const owner={email:"owner@example.invalid",tenantId:"tenant-owner"},viewer={email:"viewer@example.invalid",tenantId:"tenant-viewer"},outsider={email:"outsider@example.invalid",tenantId:"tenant-outsider"};
const tenant={id:"t-12345",name:"Fictional private campaign",goal:2500000,createdAt:"",gifts:[],prospects:[],constituents:[]};
const ref={id:tenant.id,tenantId:owner.tenantId};
async function denied(p,status){const r=await p;assert.equal(r.status,status,JSON.stringify(await r.json()));}
(async()=>{
 for(const s of [owner,viewer,outsider])await store.createAccount(s.email,"fictional-password-123",s.tenantId);
 session=owner;assert.equal((await campaigns.POST(req(tenant))).status,200);
 let list=await store.listCampaigns(owner);assert.equal(list.length,1);assert.equal(list[0].access.role,"administrator");
 const invitation=await store.access(owner,{op:"invite",ref,email:viewer.email,role:"viewer"});
 assert.ok(invitation.token);assert.doesNotMatch(JSON.stringify(await store.access(owner,{op:"team",ref})),new RegExp(invitation.token));
 session=outsider;await denied(access.POST(req({op:"redeem",token:invitation.token},"access")),403);
 session=viewer;assert.equal((await access.POST(req({op:"redeem",token:invitation.token},"access"))).status,200);
 list=(await (await campaigns.GET()).json()).campaigns;assert.equal(list.length,1);assert.equal(list[0].access.role,"viewer");
 await denied(campaigns.POST(req({...list[0],name:"forbidden"})),403);
 await denied(access.POST(req({op:"invite",ref,email:outsider.email,role:"administrator"},"access")),403);
 await denied(access.POST(req({op:"member",ref,email:owner.email,role:null},"access")),403);
 await denied(access.POST(req({op:"check",ref:{...ref,id:aclId(ref.id)}},"access")),400);
 await denied(campaigns.POST(req({...tenant,id:aclId(ref.id)})),400);
 for(const action of ["save","list","get"]){const r=await backendPost(new Request(process.env.ENGAGE_CAMPAIGN_URL,{method:"POST",headers:{authorization:`Bearer ${process.env.PORTAL_WRITE_SECRET}`,"content-type":"application/json"},body:JSON.stringify({action,tenantId:owner.tenantId,id:ref.id,body:"overwrite"})}));assert.equal(r.status,410);}
 await denied(access.POST(req({op:"check",ref},"access","https://evil.example.invalid")),400);
 const history=[{role:"user",content:"How should we recruit a campaign chair?"}];
 assert.equal((await assistant.POST(req({campaignId:ref.id,ownerTenant:ref.tenantId,messages:history},"assistant"))).status,200);
 session=owner;await store.access(owner,{op:"member",ref,email:viewer.email,role:"staff"});
 session=viewer;list=await store.listCampaigns(viewer);assert.equal(list[0].access.role,"staff");
 assert.equal((await campaigns.POST(req({...list[0],name:"Staff saved"}))).status,200);
 assert.equal((await store.getCampaign(owner,ref.id)).name,"Staff saved");
 session=owner;await store.access(owner,{op:"member",ref,email:viewer.email,role:null});
 session=viewer;assert.deepEqual((await (await campaigns.GET()).json()).campaigns,[]);
 await denied(campaigns.POST(req({...list[0],name:"stale save"})),403);
 const count=transports.filter(t=>t.action==="assist").length;
 await denied(assistant.POST(req({campaignId:ref.id,ownerTenant:ref.tenantId,messages:history},"assistant")),403);
 assert.equal(transports.filter(t=>t.action==="assist").length,count,"revoked campaign never reaches AI");
 assert.equal((await store.getCampaign(owner,ref.id)).name,"Staff saved");
 await denied(access.POST(req({op:"redeem",token:invitation.token},"access")),409);
 session=null;await denied(access.POST(req({op:"check",ref},"access")),401);await denied(campaigns.GET(),401);
 assert.ok(transports.some(t=>t.action==="campaignAccess"&&t.actor.email===viewer.email&&t.command.op==="save"),"real nested store body contract exercised");
 console.log("PASS composed actual sender/backend route/storage: owner preservation, invites identity/replay, viewer/staff/admin, retired bypasses, reserved IDs, origin, revocation and explicit CAT denial; no real network");
})().catch(e=>{console.error(e);process.exitCode=1;});
