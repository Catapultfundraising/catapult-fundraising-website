// Offline actual-owner regression. No providers, SQL, storage or network.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript"),Module=require("node:module"),test=require("node:test");
const root=process.cwd(),original=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,resolveJsonModule:true}}).outputText,f);
let usedPassages=[],afterComplete=()=>{};
let session={email:"reader@example.invalid",tenantId:"tenant-reader"},store,ai=0,knowledge=0,afterKnowledge=()=>{};
Module._load=function(n,p,main){
 if(n==="server-only")return {};
 if(n==="@/lib/campaign-platform/server")return {currentSession:async()=>session,getStore:async()=>store};
 if(n==="@/lib/campaign-platform/ai-complete")return {complete:async()=>{ai++;afterComplete();return "Offline answer.";}};
 if(n==="@/lib/campaign-platform/website-knowledge.server")return {retrieveWebsite:()=>[]};
 if(n==="@/lib/campaign-platform/approved-knowledge.server")return {retrieveApprovedKnowledge:async()=>{knowledge++;return {passages:usedPassages,state:"disabled",revision:null,approvedCount:0,recheck:async()=>{afterKnowledge();return true;}};}};
 if(n.startsWith("@/"))n=path.join(root,n.slice(2));
 return original.call(this,n,p,main);
};
global.fetch=()=>{throw Error("Network forbidden in CAT parity regression");};
const {namedPortfolioRequest,isSolicitorRosterRequest}=require("../lib/dashboard-cat/named-portfolio.ts");
const {portfolioAnswer}=require("../lib/campaign-platform/portfolio-answers.ts");
const {cleanHistory,parseAssistantRequest,packAssistantRequest,boundedJson,MAX_BODY_BYTES}=require("../lib/campaign-platform/assistant-protocol.ts");
const {applyEdit,tenantToDonors}=require("../lib/campaign-platform/adapter.ts");
const {ledgerTotals}=require("../lib/campaign-platform/ledger.ts");
const {AccessError}=require("../lib/campaign-platform/access-model.ts");
const {POST}=require("../app/api/campaign-platform/assistant/route.ts");
let tenant={id:"fictional",name:"Fictional Org",goal:1000000,createdAt:"",gifts:[],prospects:[],constituents:["Alpha Person","Beta Person","Gamma Person","Delta Person"].map((name,i)=>({cptid:15000001+i,name,state:"",given:0,profile:{id:`fictional-${i}`}}))};
tenant=applyEdit(tenant,15000001,{solicitor:"Alex Example",solicitor2:"Alex Example",stage:"Declined"});
tenant=applyEdit(tenant,15000002,{solicitor:"Other Entry",solicitor2:"Alex Example"});
tenant=applyEdit(tenant,15000003,{solicitor2:"Alex Example"});
tenant.info={leadership:[{name:"Planning Only",role:"Chair"}]};
const msg=content=>({role:"user",content});
const body=question=>({campaignId:tenant.id,ownerTenant:"tenant-owner",messages:[msg(question)]});
const req=(b,headers={})=>new Request("https://launch.example.invalid/api/campaign-platform/assistant",{method:"POST",headers:{"content-type":"application/json",...headers},body:typeof b==="string"?b:JSON.stringify(b)});

test("exact grammar preserves paired OR, names, output and qualifier denial",()=>{
 const p=namedPortfolioRequest('Which prospects are assigned to "Alex Example"?');
 assert.equal(p.kind,"supported");assert.deepEqual(p.plan.groups,[{mode:"or",filters:[{field:"solicitor",op:"eq",value:"Alex Example"},{field:"solicitor2",op:"eq",value:"Alex Example"}]}]);
 assert.equal(namedPortfolioRequest("How many prospects are assigned to Alex Example?").plan.output,"count");
 assert.equal(namedPortfolioRequest('Which prospects are assigned to "Chairs / Alex and Robin"?').plan.groups[0].filters[0].value,"Chairs / Alex and Robin");
 for(const q of ["Which prospects are assigned to Alex Example in Boston?","Which prospects are assigned to Alex Example with capacity over $10,000?","Which prospects are assigned to them?","Show prospects assigned to Alex Example sorted by giving","Which prospects are assigned to Alex Example and Robin?","Which prospects are assigned to Alex Example\u0000?"])
  assert.equal(namedPortfolioRequest(q).kind,"blocked",q);
 assert.equal(namedPortfolioRequest('Show notes containing "prospects assigned to Alex Example"').kind,"other");
 assert.ok(isSolicitorRosterRequest("Who is on our campaign committee?"));
 assert.ok(!isSolicitorRosterRequest("Who is on our campaign committee in Boston?"));
});

test("complete saved Launch projection: secondary-only, same-person once, all stages and no leadership substitution",()=>{
 const before=JSON.stringify(tenant),answer=portfolioAnswer(tenant,"Who is on our campaign committee?");
 assert.match(answer,/2 saved solicitor entries.*3 distinct prospects/);
 assert.match(answer,/Alex Example: 3 prospects; primary 1; secondary 3/);
 assert.doesNotMatch(answer,/Planning Only|Delta Person/);
 const names=portfolioAnswer(tenant,"Which prospects are assigned to Alex Example?");
 for(const name of ["Alpha Person","Beta Person","Gamma Person"])assert.match(names,new RegExp(name));
 assert.equal((names.match(/Alpha Person/g)||[]).length,1);assert.doesNotMatch(names,/Delta Person/);
 assert.match(portfolioAnswer(tenant,"How many prospects are assigned to Alex Example?"),/^3 prospects/);
 assert.equal(JSON.stringify(tenant),before);assert.deepEqual(ledgerTotals(tenant.gifts),{received:0,outstanding:0,committed:0});
 assert.equal(tenantToDonors(tenant)[0].stage,"Declined");
 assert.match(portfolioAnswer(null,"Who are our solicitors?"),/Open a saved campaign/);
 assert.match(portfolioAnswer({...tenant,constituents:[]},"Who are our solicitors?"),/^0 saved solicitor entries/);
});

test("unknown, case-collision, compound and qualified requests fail closed without broadening",()=>{
 assert.match(portfolioAnswer(tenant,"Which prospects are assigned to Nobody Example?"),/exact saved solicitor name/);
 assert.match(portfolioAnswer(tenant,"Which prospects are assigned to alex example?"),/exact saved solicitor name/);
 const collision=applyEdit(tenant,15000004,{solicitor:"alex example"});
 assert.match(portfolioAnswer(collision,"Which prospects are assigned to Alex Example?"),/differ only by letter case/);
 const compound=applyEdit(tenant,15000004,{solicitor:"Chairs / Alex and Robin"});
 assert.match(portfolioAnswer(compound,'Which prospects are assigned to "Chairs / Alex and Robin"?'),/^1 prospect/);
 for(const q of ["Who is on our campaign committee in Boston?","How many committee members gave last year?","Which prospects are assigned to Alex Example with capacity over $10,000?","Which prospects are assigned to the committee?","Show committee email addresses","Show Alex Example portfolio with capacity over $10,000"])
  assert.match(portfolioAnswer(tenant,q),/cannot apply extra conditions/,q);
 assert.equal(portfolioAnswer(tenant,"How should we recruit a campaign chair?"),null);
});

test("bounded output reports full counts and honest omitted whole rows",()=>{
 const big={...tenant,constituents:Array.from({length:40},(_,i)=>({cptid:16000000+i,recordKey:`r${i}`,name:`Person ${i}`,state:"",given:0})),edits:Object.fromEntries(Array.from({length:40},(_,i)=>[`r${i}`,{solicitor:"Alex Example"}]))};
 assert.match(portfolioAnswer(big,"Which prospects are assigned to Alex Example?"),/Showing 25 of 40 prospects/);
 assert.match(portfolioAnswer(big,"How many prospects are assigned to Alex Example?"),/^40 prospects/);
});

test("strict envelope/history refuses silent truncation, extra keys, selectors and wrong shapes",()=>{
 assert.ok(parseAssistantRequest(body("Who are our solicitors?")));
 for(const b of [{...body("q"),records:[]},{...body("q"),ownerTenant:42},{ownerTenant:"tenant-owner",messages:[msg("q")]},{messages:[{...msg("q"),injected:true}]},{messages:[{role:"system",content:"q"}]},{messages:[msg("x".repeat(2001))]},{messages:[msg("q"),{role:"assistant",content:"a"}]},{messages:Array.from({length:11},()=>msg("q"))}])assert.equal(parseAssistantRequest(b),null);
 assert.equal(cleanHistory([{role:"system",content:"x"},msg("q")]),null);
 const packed=packAssistantRequest({...body("q"),messages:[msg("old"),{role:"assistant",content:"a".repeat(5000)},msg("Which prospects are assigned to Alex Example in Boston?")]});
 assert.deepEqual(JSON.parse(packed).messages,[msg("Which prospects are assigned to Alex Example in Boston?")]);
 assert.equal(packAssistantRequest({messages:[msg("x".repeat(2001))]}),null);
 const unicode=packAssistantRequest({messages:Array.from({length:10},()=>msg("漢".repeat(2000)))});
 assert.ok(Buffer.byteLength(unicode)<=MAX_BODY_BYTES);assert.ok(parseAssistantRequest(JSON.parse(unicode)));
});

test("stream bound ignores Content-Length and rejects invalid UTF-8/JSON",async()=>{
 let cancelled=false;
 const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(MAX_BODY_BYTES+1));},cancel(){cancelled=true;}});
 await assert.rejects(boundedJson({body:stream}));assert.ok(cancelled);
 await assert.rejects(boundedJson(req("{")));
 const invalid=new ReadableStream({start(c){c.enqueue(new Uint8Array([0xc3,0x28]));c.close();}});
 await assert.rejects(boundedJson({body:invalid}));
 const encoded=new TextEncoder().encode(JSON.stringify({messages:[msg("漢")]}));
 const split=new ReadableStream({start(c){for(const byte of encoded)c.enqueue(new Uint8Array([byte]));c.close();}});
 assert.equal((await boundedJson({body:split})).messages[0].content,"漢");
});

test("actual route validates envelope, uses exact actor/ref and rechecks after saved projection await before deterministic response",async()=>{
 let deny=false,checks=0,gets=0;
 store={getCampaign:async(s,id,owner)=>{gets++;assert.equal(s,session);assert.equal(id,tenant.id);assert.equal(owner,"tenant-owner");return tenant;},access:async(s,cmd)=>{checks++;assert.deepEqual(cmd,{op:"check",ref:{id:tenant.id,tenantId:"tenant-owner"}});if(deny)throw new AccessError("denied","Access removed");}};
 const a0=ai,k0=knowledge;
 for(const q of ["Who are our solicitors?","Which prospects are assigned to Alex Example?","Which prospects are assigned to Nobody Example?","Who is on our campaign committee in Boston?","Who are the prospects at the $250,000 level?"]){
  const r=await POST(req(body(q)));assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");assert.equal((await r.json()).limited,false);
 }
 assert.equal(checks,5);assert.equal(ai,a0);assert.equal(knowledge,k0);
 deny=true;assert.equal((await POST(req(body("Who are our solicitors?")))).status,403);assert.equal(ai,a0);
 const g0=gets;assert.equal((await POST(req({...body("q"),records:[]}))).status,400);assert.equal((await POST(req("x".repeat(24001),{"content-length":"1"}))).status,400);assert.equal(gets,g0);
 assert.equal((await POST(req(body("q"),{origin:"https://wrong.example.invalid"}))).status,400);
 session=null;assert.equal((await POST(req(body("Who are our solicitors?")))).status,401);
});

test("widget calls shared whole-message packer; scope key, abort and approved icon remain",()=>{
 const s=fs.readFileSync("components/campaign-assistant.tsx","utf8");
 assert.match(s,/packAssistantRequest\(/);assert.match(s,/body,/);assert.match(s,/key=\{`edge:/);assert.match(s,/request\.current\?\.abort\(\)/);assert.equal((s.match(/src="\/brand\/cat-approved\.png"/g)||[]).length,2);
});

test("actual route retains pre/post-model and post-knowledge access fences (provider stub only)",async()=>{
 session={email:"reader@example.invalid",tenantId:"tenant-reader"};
 let deny=false,checks=0;
 store={getCampaign:async()=>tenant,access:async()=>{checks++;if(deny)throw new AccessError("denied","Access removed");}};
 let r=await POST(req(body("How should we recruit a campaign chair?")));assert.equal(r.status,200);assert.equal(checks,4);
 checks=0;afterComplete=()=>{deny=true;};
 r=await POST(req(body("How should we recruit a campaign chair?")));assert.equal(r.status,403);assert.equal(checks,3);
 deny=false;checks=0;afterComplete=()=>{};
 usedPassages=[{id:"offline-fictional",url:"",title:"Fictional offline guidance",text:"Fictional offline advice."}];
 afterKnowledge=()=>{deny=true;};
 r=await POST(req(body("How should we recruit a campaign chair?")));assert.equal(r.status,403);assert.equal(checks,4);
 usedPassages=[];afterKnowledge=()=>{};
});

// Existing focused assistant tests exercise unchanged English/no-citations and ledger contracts.
require("../lib/campaign-platform/assistant.test.ts");
