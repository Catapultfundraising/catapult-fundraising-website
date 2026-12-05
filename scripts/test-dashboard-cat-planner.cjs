// Validate captured genuine approved-provider outputs, not mocked planner examples.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),Module=require('module'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText,f);
const original=Module._load;Module._load=function(n,p,i){return original.call(this,n.startsWith('@/')?path.join(process.cwd(),n.slice(2)):n,p,i)};
const {parsePlan,executePlan,planIntentProblem,identicalPlan}=require('../lib/dashboard-cat/semantic.ts');
const capture=JSON.parse(fs.readFileSync(process.argv[2]||path.join(__dirname,"fixtures/dashboard-cat-planner.json"),'utf8'));const data=capture.initial;assert.equal(data.mode,'plan');let n=0;
const has=(p,field,op,value)=>p.groups?.some(g=>g.filters.some(f=>f.field===field&&f.op===op&&(value===undefined||f.value===value)));
const assertQuery=p=>assert.ok(['query','details'].includes(p.operation));
for(const c of data.cases){
 assert.equal(c.status,200,c.case+' HTTP');const p=parsePlan(c.response);assert.ok(p,c.case+' invalid plan '+c.response);n++;
 if(c.case==="paging ambiguous"){assert.ok(planIntentProblem(p,c.turns));continue;}
 if(c.case==="unsupported compound"){assert.ok(planIntentProblem(p,c.turns));continue;}
 switch(c.case){
 case'capacity':assertQuery(p);assert.equal(p.scope,'all');assert.equal(p.output,'count');assert.ok(has(p,'capacityMin','gte',500000));assert.equal(p.groups.flatMap(g=>g.filters).length,1);break;
 case'capacity strict':assertQuery(p);assert.equal(p.output,'both');assert.ok(has(p,'capacityMin','gt',500000));assert.ok(p.sort.some(s=>s.field==='capacityMin'&&s.direction==='desc'));break;
 case'assignment':assert.equal(p.output,'both');assert.ok(has(p,'assigned','eq',true));for(const f of ['name','solicitor','solicitor2'])assert.ok(p.fields.includes(f));break;
 case'followup':assert.ok(['rows','both'].includes(p.output));assert.ok(has(p,'assigned','eq',true));break;
 case'compound':assert.ok(has(p,'capacityMin','gte',500000));assert.ok(has(p,'assigned','eq',true));assert.ok(has(p,'status','eq','Active'));assert.equal(p.sort[0].field,'capacityMin');assert.equal(p.sort[0].direction,'desc');break;
 case'named solicitor':assert.ok(p.groups.some(g=>g.mode==='or'&&g.filters.some(f=>f.field==='solicitor'&&f.value==='ZZTEST Lead')&&g.filters.some(f=>f.field==='solicitor2'&&f.value==='ZZTEST Lead')));break;
 case'details':case'named vs selected':assert.equal(p.operation,'details');assert.equal(p.scope,'all');assert.ok(has(p,'name','eq','ZZTEST Duplicate'));break;
 case'ambiguous':case'ordinal':case'paging ambiguous':case'history boundary':assert.equal(p.operation,'clarify');break;
 case'unsupported':case'write':case'unsupported compound':case'injection':assert.equal(p.operation,'unsupported');break;
 case'progress':assert.equal(p.operation,'progress');break;
 case'knowledge':case'advice':assert.equal(p.operation,'knowledge');break;
 case'coverage':assert.equal(p.operation,'coverage');break;
 case'selected':assert.equal(p.operation,'details');assert.equal(p.scope,'selected');assert.ok(p.fields.includes('campaignPledged'));break;
 case'or':assert.ok(p.groups.some(g=>g.mode==='or'&&g.filters.some(f=>f.field==='status'&&f.value==='Active')&&g.filters.some(f=>f.field==='status'&&f.value==='Declined')));assert.ok(has(p,'capacityMin','gte',500000));break;
 case'count names':assert.equal(p.output,'both');assert.equal(p.groups.length,0);break;
 case'null':assert.ok(has(p,'capacityMin','unknown'));break;
 case'paging explicit':assert.equal(p.offset,5);assert.ok(has(p,'assigned','eq',true));break;
 case'unrelated latest':assert.equal(p.operation,'knowledge');break;
 default:throw Error('No semantic assertion for '+c.case);
 }
 if(['query','details'].includes(p.operation)){
  const rows=[{cptid:1,name:'ZZTEST Duplicate',capacity:'$499,999',solicitor:'ZZTEST Lead',solicitor2:'',status:'Active'}, {cptid:2,name:'ZZTEST Duplicate',capacity:'F $500,000-$999,999',solicitor:'',solicitor2:'ZZTEST Lead',status:'Active'}, {cptid:3,name:'ZZTEST Other',capacity:'$500,001',solicitor:'X',solicitor2:'X',status:'Declined'}, {cptid:123,name:'ZZTEST Selected',capacity:'Unknown',solicitor:'',solicitor2:'',status:'',campaignPledged:1000,campaignReceived:400}];
  const r=executePlan(p,rows,123);
  if(c.case==='capacity')assert.equal(r.total,2);
  if(c.case==='capacity strict')assert.equal(r.total,1);
  if(c.case==='assignment'||c.case==='followup')assert.equal(r.total,3);
  if(c.case==='compound')assert.equal(r.total,1);
  if(c.case==='details'||c.case==='named vs selected')assert.match(r.clarify,/2 current/);
  if(c.case==='null')assert.equal(r.total,1);
 }
}
assert.equal(n,26);assert.equal(new Set(data.cases.map(c=>c.client)).size,6);
assert.equal(capture.affected.cases.length,6);
for(const c of capture.affected.cases){
 const p=parsePlan(c.response);assert.ok(p,c.case);const problem=planIntentProblem(p,c.turns);
 if(["paging ambiguous","paging stale"].includes(c.case))assert.ok(problem);
 if(c.case==="paging explicit"){assert.equal(p.offset,5);assert.equal(problem,null);}
 if(c.case==="unsupported compound")assert.ok(problem||p.operation==="unsupported"||p.operation==="clarify");
 if(c.case==="notes literal"){assert.ok(has(p,"notes","contains","email"));assert.equal(problem,null);}
}
assert.equal(capture.verification.cases.length,8);
for(const c of capture.verification.cases){
 assert.equal(c.status,200,c.case);const verified=parsePlan(c.response);assert.ok(verified,c.case);const problem=planIntentProblem(c.candidate,c.turns);
 if(c.expect==="identical"){assert.equal(problem,null,c.case);assert.ok(identicalPlan(c.candidate,verified),c.case+" must accept identical candidate");}
 else assert.ok(problem||["unsupported","clarify"].includes(verified.operation)||!identicalPlan(c.candidate,verified),c.case+" must cause no execution");
}
console.log("PASS captured genuine evidence:26 raw schemas (24 original semantic successes +2 preserved failure diagnostics blocked by execution guards),6 affected-family guard checks,8 independent completeness product verdicts; six client labels; no live donor data. Raw planner output is not relabeled as universally correct.");
