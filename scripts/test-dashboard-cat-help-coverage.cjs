// Synthetic sender/approved-help proof, not hosted acceptance or actual writes.
const fs=require("fs"),path=require("path"),assert=require("assert/strict"),Module=require("module"),ts=require("typescript");
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
const original=Module._load;let reads=0,kind="coverage",captured=[];
Module._load=function(n,p,i){if(n==="server-only")return {};if(n==="@/lib/portal-v2/dashboard-export.server")return {readCurrentDashboardExportView:async()=>{reads++;return {state:{gifts:[]},projection:{index:[]},tracking:{prospects:{},pirs:{}},snapshot:async()=>({pool:[]})}}};return original.call(this,n.startsWith("@/")?path.join(process.cwd(),n.slice(2)):n,p,i)};
process.env.ENGAGE_EMPLOYEE_ASSIST_URL="https://catapult-calling-g3avtgydv-wwwcatapultfrcom.vercel.app/api/employee-cat-assist";process.env.PORTAL_WRITE_SECRET="ZZTEST-fake-no-secret";
const coverageQuestion="What is our gift chart prospect coverage by gift level?";
const helpQuestion="How do I assign a primary and secondary solicitor to a prospect in this dashboard?";
global.fetch=async(url,init)=>{const b=JSON.parse(init.body);captured.push(b);if(b.mode==="plan")return {ok:true,text:async()=>JSON.stringify({text:JSON.stringify({operation:kind})})};
 for(const label of ["Campaign tracking","Committee update","Your name","Primary solicitor / connection","Secondary solicitor","Save update"])assert.ok(b.system.includes(label),label+" must be in actual feature-help context");
 assert.match(b.system,/Read-only limits what CAT can perform/);assert.ok(b.messages.every(m=>m.role==="user"));return {ok:true,text:async()=>JSON.stringify({text:"Synthetic help response using verified control labels."})};};
const {answerDashboardQuestion}=require("../lib/dashboard-cat/service.server.ts"),{verificationPrompt}=require("../lib/dashboard-cat/semantic.ts"),{topicsFor}=require("../lib/dashboard-help.ts");
(async()=>{
 let requests=[];
 for(const client of ["jag","csnf","pvas","wcbhc","baq","imas"]){
  kind="coverage";captured=[];const before=reads;
  const chart=await answerDashboardQuestion(client,{messages:[{role:"user",content:coverageQuestion}]});
  assert.equal(chart.limited,false);assert.match(chart.answer,/gift chart and coverage/i);assert.match(chart.answer,/prospects listed in saved GC2P/);assert.equal(reads,before+1);assert.equal(captured.length,2);
  assert.match(captured[1].system,/by gift level/);assert.match(captured[1].system,/only one level/);
  if(client==="jag")requests.push({case:"native coverage planner",body:captured[0]},{case:"native coverage verifier",body:captured[1]});
  kind="knowledge";captured=[];const helpBefore=reads;
  const help=await answerDashboardQuestion(client,{messages:[{role:"assistant",content:"OLD PRIVATE RECORD FACTS"},{role:"user",content:helpQuestion}]});
  assert.equal(help.limited,false);assert.equal(reads,helpBefore);assert.equal(captured.length,2);assert.doesNotMatch(JSON.stringify(captured),/OLD PRIVATE RECORD FACTS/);
  const topic=topicsFor(client).find(t=>t.id==="assign-solicitors");assert.ok(topic);for(const label of ["Primary solicitor / connection","Secondary solicitor","Save update"]){assert.ok(topic.steps.join(" ").includes(label));assert.ok(fs.readFileSync(`components/${client}-data-crm.tsx`,"utf8").includes(label));}
  if(client==="jag")requests.push({case:"assignment help planner",body:captured[0]},{case:"assignment help answer",body:captured[1]});
 }
 requests.push({case:"restricted coverage verifier",body:{client:"jag",mode:"plan",system:verificationPrompt({operation:"coverage"})+"\nCurrent employee dashboard: JAG. Current selectedRecordId: none.",messages:[{role:"user",content:"Show gift chart prospect coverage only for Active prospects."}]}});
 fs.writeFileSync("/tmp/cat-remaining-requests.json",JSON.stringify(requests));
 const all= require('../lib/dashboard-help.ts').ALL_HELP_TOPICS;assert.equal(new Set(all.map(t=>t.id)).size,all.length);for(const t of all)for(const id of t.related??[])assert.ok(all.some(x=>x.id===id));
 const proof=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/dashboard-cat-help-coverage.json'),'utf8'));
 assert.equal(proof.cases.length,5);for(const c of proof.cases)assert.equal(c.status,200,c.case);
 const by=Object.fromEntries(proof.cases.map(c=>[c.case,c.text]));
 for(const c of ['native coverage planner','native coverage verifier'])assert.deepEqual(JSON.parse(by[c]),{operation:'coverage'});
 assert.deepEqual(JSON.parse(by['assignment help planner']),{operation:'knowledge'});
 assert.equal(JSON.parse(by['restricted coverage verifier']).operation,'unsupported');
 for(const label of ['Donor Lookup','Campaign tracking','Committee update','Primary solicitor / connection','Secondary solicitor','Save update'])assert.ok(by['assignment help answer'].includes(label),label);
 assert.doesNotMatch(by['assignment help answer'],/do not have specific|unable to provide|I saved|I assigned/i);
 console.log("PASS exact native all-level coverage question/all-six existing coverage owners; all-six source-verified assignment help retrieval/control labels; user-only feature guidance; one data read for coverage, zero reads/writes for help. Genuine provider proof is separate.");
})().catch(e=>{console.error(e);process.exitCode=1});
