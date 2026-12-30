// Actual Launch kit owners, fictional values only; no provider/network.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
const base=process.cwd(),load=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
Module._load=function(n,p,main){if(n.startsWith("@/"))n=path.join(base,n.slice(2));return load.call(this,n,p,main)};
const {withInfo,generateFaq}=require(base+"/lib/campaign-platform/campaign-info.ts");
const {campaignKit,recordKitVersion,restoreVersionCase,nextActionRows,kitSource}=require(base+"/lib/campaign-platform/campaign-kit.ts");
const {narrativeSource}=require(base+"/lib/campaign-platform/narrative.ts");
const {seatGiftChart}=require(base+"/lib/demo-dashboard/gift-chart-seating.ts");
const {buildGiftChart}=require(base+"/lib/gift-chart.ts");
const {tenantToDonors}=require(base+"/lib/campaign-platform/adapter.ts");
const info=withInfo({orgName:"Fictional Kit Fund",projectName:"Learning campaign",need:"A supplied need.",story:"Founded in 2014.",facts:["180 students served in 2025."],docs:[{name:"private",text:"PRIVATE 48271"}]});
const donor=(id,amount,ask=0,additionalAsk=false)=>({cptid:id,name:`Fictional ${id}`,type:"Individual",city:"",email:"",phone:"",stage:"Qualified",solicitor:"",capacity:0,capacityLabel:"",rating:"",ask,additionalAsk,gifts:[],pledge:amount?{amount,date:"",years:1,payments:[{date:"",amount:amount/3}]}:null,notes:[],flags:[]});
let checks=0;function test(label,f){f();checks++;console.log("PASS "+label)}
test("full chart and FAQ match displayed standard owner at2.5M",()=>{
 const k=campaignKit(info,2500000,[]);
 assert.deepEqual(k.chart,buildGiftChart(2500000));assert.deepEqual(k.coverage.map(c=>c.row),seatGiftChart(2500000,[]).map(s=>s.row));
 assert.match(generateFaq(info,2500000).find(f=>f.q.startsWith("How many")).a,new RegExp(k.chart.totalGifts.toLocaleString("en-US")));
 assert.equal(k.chart.rows.find(r=>r.level===250000).gifts,1);
});
test("mixed source ledger composed through real tenant adapter to kit is sum-credit",()=>{
 const t={id:"t-fictional",name:"Fictional",goal:2500000,createdAt:"",info,constituents:[{cptid:100001,recordKey:"fictional",name:"Fictional donor",given:465000,state:""}],prospects:[],edits:{},gifts:[{donor:"Fictional donor",kind:"gift",amount:165000,date:null},{donor:"Fictional donor",kind:"pledge",amount:300000,date:null}]};
 const k=campaignKit(info,t.goal,tenantToDonors(t));assert.equal(k.progress.received,165000);assert.equal(k.progress.outstanding,300000);assert.equal(k.progress.committed,465000);
 assert.equal(k.coverage.reduce((n,c)=>n+c.committedAmount,0),465000);
});
test("remaining ratio/counts use existing assigned level, never redistribute overage",()=>{
 const ds=[donor(1,250000),donor(2,0,250000),donor(3,0,250000)];
 const k=campaignKit(info,2500000,ds),r=k.coverage.find(c=>c.row.level===250000);
 assert.equal(r.row.gifts,1);assert.equal(r.committed,1);assert.equal(r.open,2);assert.equal(r.giftsRemaining,0);assert.equal(r.remainingTarget,0);assert.equal(r.remainingGap,0);
 const other=k.coverage.find(c=>c.row.level===100000);assert.equal(other.committed,0);assert.equal(other.remainingTarget,other.row.prospects);
});
test("open prospects subtracted once with nonnegative deficit and no changed full targets",()=>{
 const k=campaignKit(info,5000000,[donor(1,0,250000)]);
 const r=k.coverage.find(c=>c.row.level===250000);assert.equal(r.open,1);assert.equal(r.remainingTarget,r.row.prospects);assert.equal(r.remainingGap,r.remainingTarget-1);
 assert.deepEqual(k.chart,buildGiftChart(5000000));assert.equal(k.coverage.at(-1).remainingGap,null);
});
test("same-person additional ask is an opportunity, not an extra committed gift",()=>{
 const k=campaignKit(info,2500000,[donor(1,250000,100000,true)]);assert.equal(k.coverage.reduce((n,c)=>n+c.committed,0),1);assert.equal(k.coverage.reduce((n,c)=>n+c.open,0),1);
 assert.equal(k.coverage.find(c=>c.row.level===250000).committed,1);assert.equal(k.coverage.find(c=>c.row.level===100000).open,1);
});
test("versions are append-only copies of current text and safe facts, not private files",()=>{
 const i={...info,caseDraft:{document:{title:"Manual case",sections:[{heading:"Our story",paras:["Deliberately edited prose."]}]},source:narrativeSource(info,2500000,"case"),generatedAt:""}};
 const v=recordKitVersion(i,2500000,"Board review","v1","2026-11-29T00:00:00Z");
 assert.equal(v.kit.versions[0].caseDoc.sections[0].paras[0],"Deliberately edited prose.");assert.equal(i.kit,undefined);
 i.caseDraft.document.sections[0].paras[0]="Later edit";assert.equal(v.kit.versions[0].caseDoc.sections[0].paras[0],"Deliberately edited prose.");
 assert.doesNotMatch(JSON.stringify(v.kit.versions),/PRIVATE 48271/);
 const changed={...v,need:"Changed need"};const k=campaignKit(changed,3000000,[]);assert.ok(k.changes.some(c=>c.field==="Campaign goal"));assert.ok(k.changes.some(c=>c.field==="need"));assert.ok(k.staleCase);
 const v2=recordKitVersion(changed,3000000,"New review","v2","2026-11-30T00:00:00Z");assert.equal(v2.kit.versions.length,2);assert.equal(v2.caseDraft.document.sections[0].paras[0],"Later edit");assert.equal(v2.kit.versions[0].caseDoc.sections[0].paras[0],"Deliberately edited prose.");
});
test("restore changes case text only and keeps old provenance stale",()=>{
 const v=recordKitVersion(info,2500000,"old","v","2026-11-29").kit.versions[0];
 const current={...info,need:"New need",kit:{actions:[{id:"a",title:"Call",owner:"",due:"",status:"held",notes:""}],versions:[v]}};
 const restored=restoreVersionCase(current,v);assert.equal(restored.need,"New need");assert.deepEqual(restored.kit,current.kit);assert.ok(campaignKit(restored,3000000,[]).staleCase);
});
test("actions do not invent owner/due/status and fact comparisons ignore action updates",()=>{
 const a={id:"a",title:"Review draft",owner:"",due:"",status:"not_started",notes:""};assert.deepEqual(nextActionRows([a]),[["Review draft","Unassigned","Not set","Not started",""]]);
 assert.deepEqual(kitSource(info,2500000),kitSource({...info,kit:{actions:[a],versions:[]}},2500000));
});
console.log(`${checks}/${checks} kit owner regressions passed`);
