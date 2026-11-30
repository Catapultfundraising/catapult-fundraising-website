// Complete effective report-capacity aggregate, fictional/offline only; no provider/SQL/Blob.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module'),ts=require('typescript');
for(const ext of ['.ts','.tsx'])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
const original=Module._load;let fixture,reads=0,external=0,fail=false,sourceRows=null;
Module._load=function(n,p,i){if(n==='server-only')return {};if(n==='./common' && p.filename.endsWith('/portal-refresh/jag.ts') && sourceRows){const common=original.call(this,n,p,i);return {...common,rows:async sql=>sourceRows[sql.match(/jag\.\[([^\]]+)\]/)[1]]??[],loadedAsOf:async()=> '2026-11-29',pirLinks:async()=> ({})};}if(n==='@/lib/portal-v2/dashboard-export.server')return {readCurrentDashboardExportView:async()=>{reads++;if(fail)throw Error('private diagnostic');return fixture},reconstructDashboardExport:()=>{throw Error('Must not use a bounded export')}};return original.call(this,n.startsWith('@/')?path.join(process.cwd(),n.slice(2)):n,p,i)};
global.fetch=async()=>{external++;throw Error('No external traffic permitted')};
const {capacityCountIntent,capacityCount,dashboardCapacityMinimum}=require('../lib/dashboard-cat/capacity.ts');
const {buildReportRows}=require('../lib/portal-v2/report-route.ts');
const {runReport}=require('../lib/portal-v2/report-fields.ts');
const {canonicalPvasState}=require('../lib/portal-v2/pvas-state-wire.ts');
const {dashboardAssistantRoute}=require('../lib/dashboard-cat/route.server.ts');
const {NextRequest}=require('next/server');
const exact='How many prospects with giving capacity of $500k plus?';
for(const q of [exact,'How many prospects have capacity of at least $500,000?','Count prospects with giving capacity $0.5m or more','Number of prospects with wealth-based capacity >= $500000','How many donors have capacity $500K+?'])assert.deepEqual(capacityCountIntent(q),{threshold:500000,assigned:false},q);
assert.deepEqual(capacityCountIntent('How many Campaign Prospects have capacity of $500k plus?'),{threshold:500000,assigned:true});
assert.deepEqual(capacityCountIntent('Count assigned donors with capacity at least $500k'),{threshold:500000,assigned:true});
for(const q of ['How many prospects have capacity $500k to $1m?','How many prospects have capacity over $500k?','How many prospects with capacity $500k plus and ask $1m?','How many female prospects with capacity $500k plus?','How many prospects with capacity $500k?','How many prospects with capacity -$500k plus?'])assert.deepEqual(capacityCountIntent(q),{clarify:true},q);
for(const q of ['What is our gift-chart coverage?','How many prospects gave $500k plus?','How many donors have a campaign ask of $500k plus?','How many donors have lifetime giving of $500k plus?','Explain giving capacity'])assert.equal(capacityCountIntent(q),null,q);
const caps=['$499,999','$500,000','$500,001','$500K-$1M','$250K-$999K','Unknown','<$500K','$1M','$100K','',' $100K ','$1M','$1M','$1M+','$1M+',''];
const index=caps.map((capacity,i)=>({cptid:i+1,name:`ZZTEST ${i+1}`,kind:'Individual',city:'',capacity,ds:capacity?'DS2':'',capMin:99000000,lifetime:90000000,gifts:2,largest:80000000,last:'',years:1,band:''}));
const records=Object.fromEntries(index.map(r=>[String(r.cptid),{cptid:r.cptid,name:r.name,ds:r.capacity?{'Wealth-Based Capacity':r.capacity}:null,contact:{},summary:{}}]));
const update=(id,cptid,field,new_value)=>({id,cptid,field,new_value,old_value:null});
const state={gifts:[{id:1,cptid:9001,kind:'gift',amount:1,donor_name:'ZZTEST campaign only',gift_date:null}],prospects:[{cptid:9000,full_name:'ZZTEST added'}],batches:[],updates:[
 update(1,8,'wealth:capacity','$100K'),update(2,9,'wealth:capacity','$500K'),update(3,10,'wealth:ds',JSON.stringify({status:'matched',fields:{'Wealth-Based Capacity':'$1M+'}})),update(4,11,'wealth:ds',JSON.stringify({status:'matched',fields:{'Wealth-Based Capacity':'$1M+'}})),update(5,12,'deleted','fictional'),update(6,13,'merged_into','1'),update(7,9000,'wealth:capacity','$500K'),update(8,3,'solicitor2','ZZTEST Secondary') ]};
const tracking={prospects:{2:{solicitor:'ZZTEST Primary'},3:{solicitor2:'Unassigned'},14:{status:'Disqualified'},15:{status:'Declined'}}};
fixture={data:{asOf:'2026-11-29',index,records},state,tracking};
const rows=buildReportRows(fixture.data,state,tracking);
assert.equal(rows.length,16);assert.equal(rows.some(r=>r.cptid===12||r.cptid===13),false);
const result=capacityCount(rows,{threshold:500000,assigned:false});assert.deepEqual(result,{total:16,count:8,unknown:3});
assert.deepEqual(capacityCount(rows,{threshold:500000,assigned:true}),{total:2,count:2,unknown:0});
assert.deepEqual(rows.filter(r=>typeof r.capacityMin==='number'&&r.capacityMin>=500000).map(r=>r.cptid),[2,3,4,9,10,14,15,9000]);
assert.equal(runReport(rows,{fields:['cptid','capacity','capacityMin'],filters:[{field:'capacityMin',op:'gte',value:'500000'}]}).length,result.count,'same complete Report Builder capacity filter');
const req=q=>new NextRequest('https://fictional.test/api/jag-data-assistant',{method:'POST',headers:{origin:'https://fictional.test','content-type':'application/json'},body:JSON.stringify({recordId:2,messages:[{role:'user',content:q}]})});
(async()=>{
 for(const client of ['jag','csnf','pvas','wcbhc','baq','imas']){
  const route=dashboardAssistantRoute(client,async()=>true);
  const response=await route.POST(req(exact));assert.equal(response.status,200);const body=await response.json();assert.equal(body.limited,false);assert.match(body.answer,/8 prospects in the full current file/);assert.match(body.answer,/Counted all 16/);assert.match(body.answer,/3 have blank or unreadable/);assert.match(body.answer,/inclusive/);assert.match(body.answer,/PIR-reference values are excluded/);
  const assigned=await (await route.POST(req('How many Campaign Prospects with giving capacity of $500k plus?'))).json();assert.match(assigned.answer,/2 assigned Campaign Prospects/);
 }
 const before=reads;assert.equal((await dashboardAssistantRoute('jag',async()=>false).POST(req(exact))).status,401);assert.equal(reads,before);
 const clarification=await (await dashboardAssistantRoute('jag',async()=>true).POST(req('How many prospects with capacity $500k to $1m?'))).json();assert.match(clarification.answer,/will not guess/);assert.equal(reads,before);
 fail=true;assert.equal((await dashboardAssistantRoute('jag',async()=>true).POST(req(exact))).status,503);fail=false;
 // Actual canonical state adapter retires historical wealth overlays; current SQL-derived index
 // values (including blank/null) are already normalized by the existing PVAS source owner.
 const canonical=canonicalPvasState({v:3,stateVersion:3,giftWireVersion:3,prospects:[],batches:[],updates:[update(1,2,'wealth:capacity','$1M')]},undefined,[]);
 const canonicalRows=buildReportRows({index:[{...index[1],capacity:''},{...index[2],capacity:'$500K'}],records:{2:{contact:{}},3:{contact:{}}}},canonical,{prospects:{}});
 assert.deepEqual(capacityCount(canonicalRows,{threshold:500000,assigned:false}),{total:2,count:1,unknown:1});
 // More rows than prompt/PDF/preview limits: every current row contributes, not only first20/500/5000.
 assert.deepEqual(capacityCount(Array.from({length:6001},(_,i)=>({...rows[0],cptid:i+1,capacityMin:500000,capacity:'$500K'})),{threshold:500000,assigned:false}),{total:6001,count:6001,unknown:0});
 // Actual JAG source builder: screened rows and complete index share coded bands by CPTID.
 sourceRows={raw_donorsearch_results:[
  {CPTID:101,First_Name:'ZZTEST',Last_Name:'D',Wealth_Based_Capacity:'D - $5,000,000 - $9,999,999'},
  {CPTID:102,First_Name:'ZZTEST',Last_Name:'E',Wealth_Based_Capacity:'E–$1,000,000-$4,999,999'},
  {CPTID:103,First_Name:'ZZTEST',Last_Name:'F',Wealth_Based_Capacity:'F $500,000-$999,999'},
  {CPTID:104,First_Name:'ZZTEST',Last_Name:'G',Wealth_Based_Capacity:'G $250,000-$499,999'}]};
 const built=await require('../lib/portal-refresh/jag.ts').buildJag();
 const builtRows=buildReportRows(built.records,{gifts:[],prospects:[],batches:[],updates:[]},{prospects:{}});
 assert.equal(built.snapshot.highWealth.length,4);assert.equal(built.records.index.length,4);
 for(const row of built.snapshot.highWealth){const matched=builtRows.find(r=>r.cptid===row.cptid);assert.equal(matched.capacity,row.capacity);assert.equal(dashboardCapacityMinimum(matched.capacity),row.capMin);}
 assert.equal(capacityCount(builtRows,{threshold:500000,assigned:false}).count,3);
 // Same current full file: coded source rows plus uncoded staff rows, no double counting.
 fixture={data:built.records,state:{gifts:[],prospects:[],batches:[],updates:[update(1,103,'wealth:capacity','$100K')]},tracking:{prospects:{}}};
 const codedResponse=await (await dashboardAssistantRoute('jag',async()=>true).POST(req(exact))).json();assert.match(codedResponse.answer,/2 prospects in the full current file/);assert.match(codedResponse.answer,/DonorSearch letter-coded bands/);
 for(const [raw,min] of [['F $500,000-$999,999',500000],['F - $500,000 - $999,999',500000],['F-$500,000-$999,999',500000],['F — $500,000 - $999,999',500000],['E–$1,000,000-$4,999,999',1000000],['D - $5,000,000 - $9,999,999',5000000],['F $250K-$999K',250000],['F Unknown',null],['Net worth $1M',null]])assert.equal(dashboardCapacityMinimum(raw),min);
 assert.equal(external,0);
 console.log('PASS capacity count: exact Anthony question and inclusive amount variants; actual all-six authenticated route; complete Report Builder/manual/merged/deleted/screening/status/assignment owners; 499999/500000/500001; crossing ranges/unknown; canonical retired overlays/blank; actual JAG builder coded-band CPTID parity and staff precedence; >6000 full rows; denial/failure/no-provider.');
})().catch(e=>{console.error(e);process.exitCode=1});
