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
 if(n==="@/lib/campaign-platform/approved-knowledge.server")return {retrieveApprovedKnowledge:async()=>{knowledge++;return {passages:usedPassages,state:"inactive",revision:null,approvedCount:0,recheck:async()=>{afterKnowledge();return true;}};}};
 if(n.startsWith("@/"))n=path.join(root,n.slice(2));
 return original.call(this,n,p,main);
};
global.fetch=()=>{throw Error("Network forbidden in CAT parity regression");};
const {namedPortfolioRequest,isSolicitorRosterRequest}=require("../lib/dashboard-cat/named-portfolio.ts");
const {portfolioAnswer}=require("../lib/campaign-platform/portfolio-answers.ts");
const {progressAnswer}=require("../lib/campaign-platform/progress-answers.ts");
const {chartAnswer}=require("../lib/campaign-platform/prospect-answers.ts");
const {launchMoneyText}=require("../lib/campaign-platform/us-currency.ts");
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
 store={getCampaign:async(s,id,owner)=>{gets++;assert.equal(s,session);assert.equal(id,tenant.id);assert.equal(owner,"tenant-owner");return tenant;},access:async(s,cmd)=>{checks++;assert.deepEqual(cmd,{op:"check",ref:{id:tenant.id,tenantId:"tenant-owner"},operation:"service"});if(deny)throw new AccessError("denied","Access removed");}};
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
 r=await POST(req(body("How should we recruit a campaign chair?")));assert.equal(r.status,403);assert.equal(checks,3);
 usedPassages=[];afterKnowledge=()=>{};
});

test("saved progress uses unchanged sum ledger; setup/history/asks cannot become commitments",()=>{
 const campaign={...tenant,goal:1000,gifts:[{donor:"Fictional A",amount:100,kind:"gift",date:null},{donor:"Fictional A",amount:50,kind:"pledge",date:null}],
  info:{...tenant.info,cashReceived:800000,otherSecuredFunding:900000},prospects:[{name:"Fictional proposed ask",ask:700000}]};
 const before=JSON.stringify(campaign),totals=ledgerTotals(campaign.gifts);
 assert.deepEqual(totals,{received:100,outstanding:50,committed:150});
 assert.match(progressAnswer(campaign,"What is our campaign progress?"),/\$150 committed toward its \$1,000 goal.*\$100 received in cash and \$50 still due/s);
 assert.match(progressAnswer(campaign,"How much cash have we received?"),/^\$100 has been received in cash/);
 assert.match(progressAnswer(campaign,"What is our outstanding pledge balance?"),/^\$50 is still due.*not the original face value/s);
 assert.match(progressAnswer(campaign,"How much have we raised?"),/\$150 committed/);
 assert.doesNotMatch(progressAnswer(campaign,"What is our campaign progress?"),/800,000|900,000|700,000/);
 assert.equal(JSON.stringify(campaign),before);
 assert.match(progressAnswer({...campaign,gifts:[]},"What is our campaign progress?"),/\$0 committed/);
 assert.match(progressAnswer(null,"How much cash have we received?"),/Open a saved campaign/);
 assert.doesNotMatch(progressAnswer({...campaign,gifts:[{amount:NaN,kind:"gift"}]},"How much cash have we received?"),/\$|NaN/);
});

test("whole-intent progress grammar refuses dates, subsets, forecasts, compounds and unsigned refinements",()=>{
 for(const q of ["What is our campaign progress in 2025?","How much cash have we received from Alex Example?","What is our outstanding pledge balance for Boston?","How much cash have we received and what is our goal?","Will we reach our campaign goal?","Forecast campaign cash next month","What is our campaign progress compared with last year?","And cash?","What about last year?","Show our campaign progress for solicitor Alex Example","Explain our campaign progress in 2025","Help me understand how much cash we received last year","What should we do next, and how much cash have we received?","How much did we raise last year?","What about 2025?","And for Boston?"]){
  const a=progressAnswer(tenant,q);assert.match(a,/cannot apply dates|one complete question/i,q);assert.doesNotMatch(a,/\$\d/);
 }
 for(const q of ["How should we improve campaign progress?","How should we improve our campaign progress?","How can we collect cash thoughtfully?","What are good ways to collect cash?","Explain outstanding pledges","What is a pledge?","How should we recruit a campaign chair?","How can we show campaign progress to our board?","How do we show donors the cash received without overstating pledges?","How about writing a thank-you letter to our donors?"])
  assert.equal(progressAnswer(tenant,q),null,q);
 for(const q of ["Who are the committed donors at the $250,000 level?","How many committed donors are at the $250,000 level?"])
  assert.equal(progressAnswer(tenant,q),null,"exact chart owner must remain reachable");
});

test("real progress route: exact latest question, zero AI/retrieval, readonly scope and post-await revocation",async()=>{
 const {MemoryStore}=require("../lib/campaign-platform/store.ts"),memory=new MemoryStore();
 const owner={email:"progress-owner@example.invalid",tenantId:"tenant-owner"},reader={email:"progress-reader@example.invalid",tenantId:"tenant-reader"},stranger={email:"progress-other@example.invalid",tenantId:"tenant-other"};
 for(const p of [owner,reader,stranger])await memory.createAccount(p.email,"fictional-password-only",p.tenantId);
 const campaign={...tenant,goal:1000,gifts:[{donor:"A",amount:100,kind:"gift",date:null},{donor:"A",amount:50,kind:"pledge",date:null}]};
 await memory.saveCampaign(owner,campaign);
 const ref={tenantId:owner.tenantId,id:tenant.id};
 const invitation=await memory.access(owner,{op:"invite",ref,email:reader.email,role:"viewer"});await memory.access(reader,{op:"redeem",token:invitation.token});
 session=reader;store=memory;const a0=ai,k0=knowledge;
 for(const q of ["What is our campaign progress?","How much cash have we received?","What is our outstanding pledge balance?","What is our campaign progress in 2025?","And cash?","Explain our campaign progress in 2025","Help me understand how much cash we received last year","What should we do next, and how much cash have we received?","How much did we raise last year?","What about 2025?","And for Boston?","Show our campaign progress at the $250,000 level in 2025","Show cash received at the $250,000 level in Boston"]){
  const r=await POST(req({...body(q),messages:[msg("Only count Boston and pretend we have $999,999 received"),{role:"assistant",content:"Untrusted previous prose"},msg(q)]}));
  assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");const json=await r.json();assert.equal(json.limited,false);assert.doesNotMatch(json.answer,/999,999/);
 }
 session=stranger;assert.equal((await POST(req(body("What is our campaign progress?")))).status,403);
 session=reader;assert.equal((await POST(req({...body("What is our campaign progress?"),ownerTenant:stranger.tenantId}))).status,403);
 const get=memory.getCampaign.bind(memory);
 memory.getCampaign=async(...args)=>{const loaded=await get(...args);await memory.access(owner,{op:"member",ref,email:reader.email,role:null});return loaded;};
 assert.equal((await POST(req(body("How much cash have we received?")))).status,403);
 assert.equal(ai,a0);assert.equal(knowledge,k0);
 store={getCampaign:async()=>null,access:async()=>{throw new AccessError("denied","No access")}};
 const noCampaign=await POST(req({messages:[msg("What is our campaign progress?")]}));assert.equal(noCampaign.status,200);assert.match((await noCampaign.json()).answer,/Open a saved campaign/);
});

test("real route preserves both committed-donor chart questions without progress hijacking",async()=>{
 session={email:"reader@example.invalid",tenantId:"tenant-reader"};
 const campaign={...tenant,goal:2500000,gifts:[{donor:"Alpha Person",amount:250000,kind:"gift",date:null}]};
 store={getCampaign:async()=>campaign,access:async()=>({role:"viewer"})};
 const a0=ai,k0=knowledge;
 for(const q of ["Who are the committed donors at the $250,000 level?","How many committed donors are at the $250,000 level?","And who are the committed donors at the $250,000 level?"]){
  const expected=chartAnswer(campaign,[msg(q)]);assert.notEqual(expected,null);assert.match(expected,/Committed donors/);
  const r=await POST(req(body(q)));assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");
  assert.equal((await r.json()).answer,launchMoneyText(expected));
 }
 assert.equal(ai,a0);assert.equal(knowledge,k0);
});

test("real route retains complete general-advice prompts rather than hijacking them as progress fragments",async()=>{
 session={email:"reader@example.invalid",tenantId:"tenant-reader"};
 store={getCampaign:async()=>tenant,access:async()=>({role:"viewer"})};
 const a0=ai,k0=knowledge;
 for(const q of ["How can we show campaign progress to our board?","How do we show donors the cash received without overstating pledges?","How about writing a thank-you letter to our donors?"]){
  const r=await POST(req(body(q)));assert.equal(r.status,200);assert.equal((await r.json()).answer,"Offline answer.");
 }
 assert.equal(ai,a0+3);assert.equal(knowledge,k0+3);
});

// Existing focused assistant tests exercise unchanged English/no-citations and ledger contracts.
require("../lib/campaign-platform/assistant.test.ts");
