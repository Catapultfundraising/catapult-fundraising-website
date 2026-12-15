// Fictional actual-handler proof. All external I/O is denied.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript"),Module=require("node:module"),test=require("node:test");
const root=process.cwd(),load=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,resolveJsonModule:true}}).outputText,f);
let session={email:"reader@example.invalid",tenantId:"tenant-reader"},checks=0,reads=0,ai=0,deny=false,modelText="Offline advice.",afterModel=()=>{};
let tenant={id:"fictional",name:"Fictional Org",goal:1000000,createdAt:"",gifts:[],prospects:[],constituents:[{cptid:15000001,recordKey:"one",name:"Alpha Person",state:"NV",given:0},{cptid:15000002,recordKey:"two",name:"Beta Person",state:"CA",given:0}]};
const store={getCampaign:async()=>{reads++;return structuredClone(tenant);},access:async()=>{checks++;if(deny)throw Error("denied");return {role:"viewer"};}};
Module._load=function(n,p,main){
 if(n==="server-only")return {};
 if(n==="@/lib/campaign-platform/server")return {currentSession:async()=>session,getStore:async()=>store};
 if(n==="@/lib/campaign-platform/ai-complete" || n==="./ai-complete" && p?.filename.endsWith("document-questions.server.ts"))return {complete:async()=>{ai++;afterModel();return modelText; }};
 if(n==="@/lib/campaign-platform/website-knowledge.server")return {retrieveWebsite:()=>[]};
 if(n==="@/lib/campaign-platform/approved-knowledge.server")return {retrieveApprovedKnowledge:async()=>({passages:[],state:"inactive",revision:null,approvedCount:0,recheck:async()=>true})};
 if(n.startsWith("@/"))n=path.join(root,n.slice(2));
 return load.call(this,n,p,main);
};
global.fetch=()=>{throw Error("Network forbidden");};
process.env.PORTAL_WRITE_SECRET="fictional-local-signing-key-not-a-credential";
const protocol=require("../lib/campaign-platform/assistant-protocol.ts");
const context=require("../lib/campaign-platform/assistant-context.server.ts");
const {admitAssistant}=require("../lib/campaign-platform/assistant-request.server.ts");
const {parseRecordQuery}=require("../lib/campaign-platform/record-query.ts");
const {POST}=require("../app/api/campaign-platform/assistant/route.ts");
const binding={session:"fictional-session",tenant:"tenant-reader",campaign:"fictional",owner:"tenant-owner",nonce:context.newReadNonce()};
const plan=()=>parseRecordQuery("How many records in NV?",new Date("2026-12-11T12:00:00Z"));
const body=q=>({campaignId:"fictional",ownerTenant:"tenant-owner",messages:[{role:"user",content:q}]});
const req=(b,cookie="catapult_cp_session=fictional-session",origin="https://launch.example.invalid")=>new Request("https://launch.example.invalid/api/campaign-platform/assistant",{method:"POST",headers:{"content-type":"application/json",origin,cookie},body:JSON.stringify(b)});
test("signed reads bind exact plan, session, campaign, owner, browser nonce, purpose and TTL",()=>{
 const p=plan(),token=context.signReadPlan(p,"context",binding,1000);
 assert.ok(token);assert.deepEqual(context.verifyReadPlan(token,"context",binding,1001),p);
 for(const key of ["session","tenant","campaign","owner","nonce"])assert.equal(context.verifyReadPlan(token,"context",{...binding,[key]:key==="nonce"?context.newReadNonce():"changed"},1001),null,key);
 assert.equal(context.verifyReadPlan(token,"proposal",binding,1001),null);
 assert.equal(context.verifyReadPlan(token+"x","context",binding,1001),null);
 assert.equal(context.verifyReadPlan(token,"context",binding,601000),null);
 assert.equal(context.verifyReadPlan(token,"context",binding,999),null);
 assert.equal(context.signReadPlan({...p,filters:[{field:"state",value:["NV"]}]},"context",binding,1000),null);
 assert.equal(context.requestCookie(req(body("q"),"catapult_cp_session=a; catapult_cp_session=b"),"catapult_cp_session"),null);
});
test("request tokens have bounded scalar shape and history packing retains them",()=>{
 for(const field of ["contextToken","proposalToken"]){
  for(const value of [null,[],{},12,"","x".repeat(6001)])assert.equal(protocol.parseAssistantRequest({...body("q"),[field]:value}),null);
  assert.equal(JSON.parse(protocol.packAssistantRequest({...body("q"),[field]:"opaque"}))[field],"opaque");
 }
});
test("bounded per-instance admission limits concurrent work, release is idempotent and window resets",()=>{
 const a=admitAssistant("fictional-budget",1000),b=admitAssistant("fictional-budget",1000);
 assert.ok(a&&b);assert.equal(admitAssistant("fictional-budget",1000),null);a();a();assert.ok(admitAssistant("fictional-budget",1000));b();
 for(let i=0;i<30;i++){const done=admitAssistant("fictional-rate",1000);assert.ok(done);done();}
 assert.equal(admitAssistant("fictional-rate",1001),null);assert.ok(admitAssistant("fictional-rate",61000));
});
test("actual handler signs initial read, proposes exact amendment and Confirm reads changed current records without model",async()=>{
 const initial=await POST(req(body("How many records in NV?"))),j=await initial.json();
 assert.equal(initial.status,200);assert.match(j.answer,/1/);assert.equal(typeof j.contextToken,"string");
 const cookie="catapult_cp_session=fictional-session; "+initial.headers.get("set-cookie").split(";")[0];
 const proposal=await POST(req({...body("List them"),contextToken:j.contextToken},cookie)),pj=await proposal.json();
 assert.equal(typeof pj.proposalToken,"string");assert.match(pj.answer,/Confirm/);assert.doesNotMatch(pj.answer,/Alpha Person/);
 tenant.constituents.push({cptid:15000003,recordKey:"three",name:"Gamma Person",state:"NV",given:0});
 const before=reads,confirmed=await POST(req({...body("Confirm"),proposalToken:pj.proposalToken},cookie)),cj=await confirmed.json();
 assert.equal(confirmed.status,200);assert.equal(reads,before+1);assert.match(cj.answer,/Alpha Person/);assert.match(cj.answer,/Gamma Person/);assert.doesNotMatch(cj.answer,/Beta Person/);assert.equal(ai,0);
 const wrong=await (await POST(req({...body("Confirm"),proposalToken:pj.proposalToken},cookie.replace("fictional-session","different-session")))).json();
 assert.match(wrong.answer,/expired|different session/);assert.equal(ai,0);
 const unsupported=await (await POST(req({...body("Only those who attended last Tuesday"),contextToken:j.contextToken},cookie))).json();
 assert.match(unsupported.answer,/full question|restate/);assert.equal(ai,0);
});
test("actual handler refuses auth, origin, envelope and revoked-access boundaries before model",async()=>{
 const before=ai;
 session=null;assert.equal((await POST(req(body("q")))).status,401);session={email:"reader@example.invalid",tenantId:"tenant-reader"};
 assert.equal((await POST(req(body("q"),undefined,"https://evil.invalid"))).status,400);
 assert.equal((await POST(req({...body("q"),records:[]}))).status,400);
 deny=true;assert.notEqual((await POST(req(body("How many records?")))).status,200);deny=false;
  assert.equal(ai,before);assert.ok(checks>0);
});
test("actual document route selects exact named saved text, refuses binary and fences changed bytes without advice fallback",async()=>{
 const text="The fictional campaign timeline begins in May after board review.";
 const file={id:"file-one",name:"Case.txt",type:"text/plain",size:Buffer.byteLength(text),data:"data:text/plain;base64,"+Buffer.from(text).toString("base64"),category:"case",visibility:"internal"};
 tenant.info={setup:{attachments:[file,{...file,id:"file-two",name:"Other.txt"}]}};
 const before=ai;
 const ambiguous=await (await POST(req(body("What does our saved supporting file say about the timeline?")))).json();
 assert.match(ambiguous.answer,/choose|name/i);assert.equal(ai,before);
 modelText=JSON.stringify({title:"",sections:[{heading:"",paragraphs:[{text,factIds:["doc0"]}]}]});
 const grounded=await (await POST(req(body('What does our saved file "Case.txt" say about the timeline?')))).json();
 assert.match(grounded.answer,/fictional campaign timeline/);assert.equal(grounded.limited,false);assert.equal(ai,before+1);
 tenant.info.setup.attachments=[{...file,name:"Case.pdf",type:"application/pdf",data:"data:application/pdf;base64,"+Buffer.from(text).toString("base64")}];
 const binary=await (await POST(req(body('What does our saved file "Case.pdf" say about the timeline?')))).json();
 assert.match(binary.answer,/cannot read PDF|cannot read.*Office/i);assert.equal(ai,before+1);
 tenant.info.setup.attachments=[file];
 afterModel=()=>{tenant.info.setup.attachments=[];};
 const stale=await POST(req(body('What does our saved file "Case.txt" say about the timeline?')));
 assert.notEqual(stale.status,200);assert.doesNotMatch(JSON.stringify(await stale.json()),/fictional campaign timeline/);
 afterModel=()=>{};
});
