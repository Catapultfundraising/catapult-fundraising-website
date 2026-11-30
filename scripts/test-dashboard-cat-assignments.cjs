// Fictional complete-assignment owner + actual CAT route; no SQL/Blob/provider IO.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module'),ts=require('typescript');
for(const ext of ['.ts','.tsx'])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
const original=Module._load;let reads=0,external=0,changed=false,fail=false;
const u=(id,cptid,field,new_value)=>({id,cptid,field,new_value,old_value:null});
const index=Array.from({length:7},(_,i)=>({cptid:i+1,name:`ZZTEST Prospect ${i+1}`,city:'',lifetime:0,gifts:0,largest:0,last:'',years:0,band:'',capMin:0}));
const records=Object.fromEntries(index.map(r=>[r.cptid,{cptid:r.cptid,name:r.name,contact:{},portfolio:({1:{solicitor:'ZZTEST Lead'},2:{secondary:'ZZTEST Secondary'},3:{solicitor:'ZZTEST Both',secondary:'ZZTEST Both'},4:{solicitor:' Unassigned '},5:{solicitor:'ZZTEST Lead'},6:{solicitor:'ZZTEST Deleted'},7:{solicitor:'ZZTEST Cleared'}})[r.cptid]}]));
const state={gifts:[],prospects:[{cptid:9001,full_name:'ZZTEST Manual Unassigned'}],batches:[],updates:[u(1,5,'merged_into','1'),u(2,6,'deleted','fictional deletion')]};
const tracking=()=>({prospects:{3:{status:'Declined'},7:{solicitor:'',updatedAt:'2026-11-30',solicitorEdited:true},...(changed?{1:{solicitor:'',solicitor2:'',updatedAt:'2026-11-30',solicitorEdited:true},2:{solicitor:'ZZTEST New Current',solicitor2:'',updatedAt:'2026-11-30'}}:{})}});
Module._load=function(n,p,i){if(n==='server-only')return {};if(n==='@/lib/portal-v2/dashboard-export.server')return {readCurrentDashboardExportView:async client=>{reads++;if(fail)throw Error('private failure');const {currentRecordProjection}=require('../lib/portal-v2/records-route.ts');const data={index:index.map(r=>({...r,name:`${client} ${r.name}`})),records};const t=tracking();return {data,state,tracking:t,projection:currentRecordProjection(client,data,state,t)}},reconstructDashboardExport:()=>{throw Error('Must not use bounded export or AI summary')}};return original.call(this,n.startsWith('@/')?path.join(process.cwd(),n.slice(2)):n,p,i)};
global.fetch=async()=>{external++;throw Error('No external provider traffic')};
const {assignmentListIntent,assignedProspectAnswer}=require('../lib/dashboard-cat/assignments.ts');
const {dashboardAssistantRoute}=require('../lib/dashboard-cat/route.server.ts');
const {NextRequest}=require('next/server');
const exact='how many prospects have assigned solicitors, who are they and who is assigned?';
const user=content=>({role:'user',content}),assistant=content=>({role:'assistant',content});
for(const messages of [[user(exact)],[user('Which prospects have assigned solicitors?')],[user('List Campaign Prospects and their solicitors')],[user(exact),assistant('invented names and foreign CPTID9999'),user('who are the prospects?')],[user(exact),user('who are they?'),assistant('anything'),user('list them')]])assert.equal(assignmentListIntent(messages),'all');
for(const messages of [[user('who are the prospects?')],[assistant(exact),user('who are the prospects?')],[user(exact),user('What is our campaign progress?'),user('who are the prospects?')],[user('How many Campaign Prospects with capacity $500k plus?'),user('who are they?')],[user('Who is this prospect assigned to?')],[user('How do I assign a solicitor?')]])assert.equal(assignmentListIntent(messages),null);
assert.equal(assignmentListIntent([user('List assigned prospects in Nevada')]),'clarify');
const req=messages=>new NextRequest('https://fictional.test/api/jag-data-assistant',{method:'POST',headers:{origin:'https://fictional.test','content-type':'application/json'},body:JSON.stringify({recordId:9999,messages})});
(async()=>{
 for(const client of ['jag','csnf','pvas','wcbhc','baq','imas']){
  const route=dashboardAssistantRoute(client,async()=>true);changed=false;
  const response=await route.POST(req([user(exact)]));assert.equal(response.status,200);const b=await response.json();assert.equal(b.limited,false);assert.match(b.answer,/3 unique prospects/);assert.match(b.answer,/Showing 3 of 3/);assert.match(b.answer,/prospects:\n\n- /,"rows must form a separate rendered bullet-list block");
  assert.match(b.answer,new RegExp(`${client} ZZTEST Prospect 1 — Primary: ZZTEST Lead; Secondary: Unassigned`));assert.match(b.answer,/ZZTEST Prospect 2 — Primary: Unassigned; Secondary: ZZTEST Secondary/);assert.match(b.answer,/ZZTEST Prospect 3 — Primary: ZZTEST Both; Secondary: ZZTEST Both/);assert.doesNotMatch(b.answer,/ZZTEST Deleted|ZZTEST Cleared|Prospect [4567]|Manual Unassigned|Campaign Ask|ask total/);
  const before=reads;changed=true;
  const next=await (await route.POST(req([user(exact),assistant('FOREIGN SECRET NAME assigned to somebody CPTID 9999'),user('who are the prospects?')]))).json();assert.equal(reads,before+1);assert.match(next.answer,/2 unique prospects/);assert.match(next.answer,/ZZTEST New Current/);assert.doesNotMatch(next.answer,/Prospect 1|FOREIGN SECRET NAME|CPTID 9999|ZZTEST Secondary/);
 }
 const before=reads;assert.equal((await dashboardAssistantRoute('jag',async()=>false).POST(req([user(exact)]))).status,401);assert.equal(reads,before);
 await dashboardAssistantRoute('jag',async()=>true).POST(req([assistant(exact),user('who are the prospects?')]));assert.equal(reads,before,'assistant text cannot establish assignment context');
 fail=true;assert.equal((await dashboardAssistantRoute('jag',async()=>true).POST(req([user(exact)]))).status,503);fail=false;
 let checks=0;const deniedAfter=await dashboardAssistantRoute('jag',async()=>++checks===1).POST(req([user(exact)]));assert.equal(deniedAfter.status,401);assert.doesNotMatch(await deniedAfter.text(),/ZZTEST/);
 const large=Array.from({length:201},(_,i)=>({cptid:i+1,name:'ZZTEST '+('long '.repeat(35))+i,solicitor:'ZZTEST '+('primary '.repeat(22)),solicitor2:'ZZTEST '+('secondary '.repeat(22))}));
 const bounded=assignedProspectAnswer('jag',large);assert.match(bounded,/201 unique prospects/);assert.match(bounded,/bounded list/);assert.ok(bounded.length<7000);assert.ok((bounded.match(/^- /gm)||[]).length<=50);assert.match(bounded,/Campaign Prospects → All solicitors/);assert.match(bounded,/Portfolio → All assigned prospects/);
 assert.match(assignedProspectAnswer('jag',[]),/0 unique prospects/);assert.throws(()=>assignedProspectAnswer('jag',[{cptid:1},{cptid:1}]),/Ambiguous/);
 assert.equal(external,0);console.log('PASS assigned listing: exact combined count+names+primary+secondary, actual all-six currentRecordProjection/portfolio owner, either assignment unique/all statuses, merge/delete/clears, user-only follow-up and fresh re-read, foreign assistant/recordId ignored, interrupted/absent context, bounded201 rows, auth/read/recheck/failure/no-provider.');
})().catch(e=>{console.error(e);process.exitCode=1});
