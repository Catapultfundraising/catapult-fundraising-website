// Composed website route -> actual EngageStore -> backend route -> actual AI transport. Fictional memory DB, fake AI wire only.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript"),Module=require("node:module");
const root=process.cwd(),backend=process.env.CP_BACKEND_FIXTURE_ROOT;if(!backend)throw Error("CP_BACKEND_FIXTURE_ROOT required");
const original=Module._load;for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,resolveJsonModule:true}}).outputText,f);
let session,store;
Module._load=function(n,p,main){
 if(n==="server-only")return{};
 if(n==="next/server")n=require.resolve("next/server",{paths:[root]});
 const back=p?.filename.startsWith(backend);
 if(back&&n==="@/lib/db")return{getDb:()=>({kind:"memory"})};
 if(back&&n==="@/lib/db/mssql")return{q:()=>{throw Error("Unexpected SQL")},qOnce:()=>{throw Error("Unexpected SQL")}};
 if(n==="@/lib/campaign-platform/server")return{currentSession:async()=>session,getStore:async()=>store};
 if(n.startsWith("@/"))n=path.join(back?backend:root,n.slice(2));
 return original.call(this,n,p,main);
};
process.env.PORTAL_WRITE_SECRET="fictional-draft-transport-secret-123";process.env.ENGAGE_CAMPAIGN_URL="https://engage.example.invalid/api/campaign-platform";
delete process.env.OPENAI_API_KEY;process.env.openai_api_key="fictional-wire-key-never-sent";
const backendPost=require(path.join(backend,"app/api/campaign-platform/route.ts")).POST;
const {EngageStore}=require("../lib/campaign-platform/engage-store.ts");
const {withInfo}=require("../lib/campaign-platform/campaign-info.ts");
const {narrativeSource,narrativeFacts}=require("../lib/campaign-platform/narrative.ts");
const drafts=require("../app/api/campaign-platform/drafts/route.ts");
const assistant=require("../app/api/campaign-platform/assistant/route.ts");
store=new EngageStore();
const owner={email:"draft-owner@example.invalid",tenantId:"draft-owner"},member={email:"draft-member@example.invalid",tenantId:"draft-member"};
const info=withInfo({orgName:"Fictional School",mission:"Help families learn.",need:"More families need reading space.",project:"Create a reading room."});
const campaign={id:"t-transport-123",name:info.orgName,goal:5000000,createdAt:"",gifts:[],prospects:[],info};
const ref={id:campaign.id,tenantId:owner.tenantId};
const output=JSON.stringify({title:"Room to Learn",sections:[{heading:"A place for families",paragraphs:[{text:"More families need reading space. This campaign will create a reading room.",factIds:["need","project"]}]}]});
const calls=[],backendCalls=[];let duringAi=null;
global.fetch=async(url,init)=>{
 const body=JSON.parse(init.body);
 if(url===process.env.ENGAGE_CAMPAIGN_URL){backendCalls.push(body);return backendPost(new Request(url,init));}
 assert.equal(url,"https://api.openai.com/v1/chat/completions","No real network");
 calls.push(body);if(duringAi)await duringAi();
 return Response.json({choices:[{message:{content:output}}]});
};
const req=(b,route="drafts")=>new Request(`https://website.example.invalid/api/campaign-platform/${route}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)});
const body={campaignId:campaign.id,ownerTenant:owner.tenantId,kind:"case",source:narrativeSource(info,campaign.goal,"case")};
(async()=>{
 for(const s of [owner,member])await store.createAccount(s.email,"fictional-password-123",s.tenantId);await store.saveCampaign(owner,campaign);session=owner;
 let r=await drafts.POST(req(body));assert.equal(r.status,200,JSON.stringify(await r.clone().json()));assert.equal((await r.json()).ai,true);
 assert.equal(calls[0].max_tokens,2400);assert.equal(calls[0].response_format.type,"json_schema");assert.equal(calls[0].response_format.json_schema.strict,true);const paragraphSchema=calls[0].response_format.json_schema.schema.properties.sections.items.properties.paragraphs.items;assert.deepEqual(paragraphSchema.required,["text","factIds"]);assert.equal(paragraphSchema.properties.factIds.minItems,1);assert.deepEqual(paragraphSchema.properties.factIds.items.enum,narrativeFacts(info,campaign.goal,"case").map(f=>f.id));assert.equal(backendCalls.find(c=>c.action==="assist").purpose,"draft");
 const invite=await store.access(owner,{op:"invite",ref,email:member.email,role:"viewer"});await store.access(member,{op:"redeem",token:invite.token});session=member;
 const n=calls.length;r=await drafts.POST(req(body));assert.equal(r.status,403);assert.equal(calls.length,n);
 // Backend itself refuses viewer draft purpose even if website were bypassed.
 r=await backendPost(new Request(process.env.ENGAGE_CAMPAIGN_URL,{method:"POST",headers:{authorization:`Bearer ${process.env.PORTAL_WRITE_SECRET}`,"content-type":"application/json"},body:JSON.stringify({action:"assist",actor:member,ref,purpose:"draft",factIds:["need","project"],system:"Return JSON",messages:[{role:"user",content:"Draft JSON"}]})}));assert.equal(r.status,403);assert.equal(calls.length,n);
 r=await assistant.POST(req({campaignId:campaign.id,ownerTenant:ref.tenantId,messages:[{role:"user",content:"How can we organize campaign leadership?"}]},"assistant"));assert.equal(r.status,200);assert.equal(calls.at(-1).max_tokens,700);assert.equal(calls.at(-1).response_format,undefined);
 await store.access(owner,{op:"member",ref,email:member.email,role:"staff"});
 duringAi=async()=>{await store.access(owner,{op:"member",ref,email:member.email,role:"viewer"});duringAi=null;};
 r=await drafts.POST(req(body));assert.equal(r.status,403,"completed downgrade blocks AI result in actual composed backend+website route");
 console.log("PASS actual composed draft transport:2400 strict fact-ID-enum JSON schema owner, viewer403 before provider at both routes, CAT default700 unchanged, downgrade during AI403; no real network/accounts.");
})().catch(e=>{console.error(e);process.exitCode=1;});
