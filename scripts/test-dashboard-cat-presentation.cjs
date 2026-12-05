// Fictional records only. Presentation must not change query/confirmation meaning.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module'),ts=require('typescript');
for(const ext of ['.ts','.tsx'])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
const original=Module._load;Module._load=function(n,p,i){if(n==='server-only')return {};return original.call(this,n.startsWith('@/')?path.join(process.cwd(),n.slice(2)):n,p,i)};
const {renderPlan,executePlan}=require('../lib/dashboard-cat/semantic.ts');
const {renderPeriodGiving}=require('../lib/dashboard-cat/period-giving.ts');
const {reviewCarriedPlan}=require('../lib/dashboard-cat/followup.ts');
const plan={operation:'query',scope:'all',output:'count',fields:['name'],groups:[{mode:'and',filters:[{field:'capacityMin',op:'gte',value:500000},{field:'assigned',op:'eq',value:false}]}],sort:[],offset:0,limit:25};
const result={total:122,available:400,unknownCapacity:100,rows:[]};
const before=JSON.stringify(plan);
for(const client of ['jag','csnf','pvas','wcbhc','baq','imas']){
 const answer=renderPlan(client,plan,result,'2026-11-29');
 if(process.env.CAT_PRESENTATION_CAPTURE)fs.writeFileSync('/workspace/plain-before.txt',answer);
 assert.match(answer,/^122 prospects have recorded giving capacity of \$500,000 or more and no assigned solicitor\./);
 assert.match(answer,/100 prospects with no usable giving-capacity rating/);
 assert.match(answer,/not included in a capacity amount comparison/);
 assert.match(answer,/minimum of each recorded range/);
 assert.match(answer,/group checked before applying your conditions includes 100 prospects/);
 assert.match(answer,/all prospects, regardless of status/);
 assert.doesNotMatch(answer,/Source dated|2026-11-29/);
 assert.doesNotMatch(answer,/\bgte\b|\beq\b|\bAND\b|full-current|authorized|CAT instructions|normaliz|merged\/deleted|Selection:/);
 const review=reviewCarriedPlan(client,plan);
 assert.match(review,/recorded giving capacity of \$500,000 or more and no assigned solicitor/);
 assert.doesNotMatch(review,/\bgte\b|\beq\b|\bAND\b|full current file|predicate|surviving|authorized/);
}
assert.equal(JSON.stringify(plan),before,'display does not mutate signed plan');
const {payloadText}=require('../lib/dashboard-cat/service.server.ts');
const partial={title:'ZZTEST Chart',cols:[{label:'Amount'}],sections:[{rows:Array.from({length:21},()=>[100])}]};
assert.match(payloadText(partial),/PARTIAL/,'internal bounded context keeps its existing warning');
assert.match(payloadText(partial,20,7000,true),/Only part of the chart is shown/);
assert.doesNotMatch(payloadText(partial,20,7000,true),/PARTIAL|Do not infer|End of this saved selection/);

const rows=[{cptid:1,name:'ZZTEST A',capacity:'$500,000',solicitor:''},{cptid:2,name:'ZZTEST B',capacity:'$500,001',solicitor:''},{cptid:3,name:'ZZTEST C',capacity:'Unknown',solicitor:''}];
assert.equal(executePlan(plan,rows).total,2);
for(const [op,words,total] of [['gt','more than $500,000',1],['gte','$500,000 or more',2],['lt','less than $500,000',0],['lte','$500,000 or less',1],['eq','exactly $500,000',1]]){
 const p={...plan,groups:[{mode:'and',filters:[{field:'capacityMin',op,value:500000}]}]};
 assert.match(renderPlan('pvas',p,executePlan(p,rows)),new RegExp(words.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));assert.equal(executePlan(p,rows).total,total);
}
const unknown={...plan,groups:[{mode:'and',filters:[{field:'capacityMin',op:'unknown'}]}]};
assert.match(renderPlan('pvas',unknown,executePlan(unknown,rows)),/no usable giving-capacity rating/);
assert.doesNotMatch(renderPlan('pvas',unknown,executePlan(unknown,rows)),/not included in a capacity amount comparison/);
const nested={...plan,groups:[{mode:'or',filters:[{field:'status',op:'eq',value:'Active'},{field:'status',op:'eq',value:'Cultivation'}]},plan.groups[0]]};
const nestedText=reviewCarriedPlan('jag',nested);assert.match(nestedText,/either.*Active.*or.*Cultivation/);assert.match(nestedText,/and no assigned solicitor/);
const listed={...plan,output:'both',fields:['name','solicitor','solicitor2']};const list=renderPlan('jag',listed,executePlan(listed,rows));assert.match(list,/Showing 2 of 2/);assert.match(list,/ZZTEST A/);assert.match(list,/Primary solicitor: Not recorded/);
const notes={...listed,fields:['notes'],groups:[{mode:'and',filters:[{field:'notes',op:'contains',value:'email'}]}]};assert.match(renderPlan('jag',notes,{...result,total:0}),/does not establish consent or email opt-in/);
const period={operation:'periodGiving',scope:'all',period:{basis:'calendar',year:2025},threshold:{op:'gt',amount:'1000.00'},output:'count',groups:[],sort:[],offset:0,limit:25};
const periodResult={period:{label:'calendar 2025 (January 1–December 31, 2025)'},total:34,rows:[],noHistory:4,uncertain:2,withHistory:100,source:'historical gift rows',asOf:'2026-11-29'};
const annual=renderPeriodGiving('jag',period,periodResult);assert.match(annual,/^34 donors gave more than \$1,000/);assert.match(annual,/cumulative/);assert.doesNotMatch(annual,/Source dated|2026-11-29/);assert.match(annual,/2.*excluded/);assert.match(annual,/4.*no recorded/);assert.match(annual,/not a complete donor count/);assert.doesNotMatch(annual,/surviving|signed historical|authorized/);
assert.equal(renderPeriodGiving('baq',period,{unavailable:'History unavailable, not zero donors.'}),'History unavailable, not zero donors.');
// Literal text is quoted exactly, not rewritten into a different signed selection.
const literal='Line one'+String.fromCharCode(13,10)+'He said "Active and Pending" or "Qualified"'+String.fromCharCode(9);
for(const code of [13,10,9])assert.ok(literal.includes(String.fromCharCode(code)),'fixture includes actual control character '+code);
const exactText={...plan,groups:[{mode:'and',filters:[{field:'notes',op:'eq',value:literal},{field:'status',op:'eq',value:'Active and Pending'}]}]};
const containsText={...exactText,groups:[{mode:'and',filters:[{field:'notes',op:'contains',value:literal}]}]};
const exactReview=reviewCarriedPlan('jag',exactText),containsReview=reviewCarriedPlan('jag',containsText);
assert.ok(exactReview.includes('saved notes exactly '+JSON.stringify(literal)));
assert.ok(exactReview.includes('status exactly "Active and Pending"'));
assert.ok(containsReview.includes('saved notes containing the literal text '+JSON.stringify(literal)));
assert.notEqual(exactReview,containsReview);
assert.ok(!exactReview.includes(JSON.stringify(literal.split(String.fromCharCode(13)).join(' ').split(String.fromCharCode(10)).join(' '))));
assert.equal(exactText.groups[0].filters[0].value,literal);
const annualReview=reviewCarriedPlan('jag',period);assert.match(annualReview,/more than \$1,000/);assert.match(annualReview,/2025/);
console.log('PASS plain-language presentation: all-six count/list/review, exact operators/AND-OR, unknown exclusions, period caveats, signed plan unchanged.');
