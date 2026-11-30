// Fictional in-memory owners + actual authenticated route composition; no live client data.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
const original=Module._load;let reads=0,activeView=null,calls=[],reply=null,reviewer=null,knowledgeReply=null;
Module._load=function(n,p,i){
 if(n==="server-only")return {};
 if(n==="@/lib/portal-v2/dashboard-export.server")return {readCurrentDashboardExportView:async()=>{reads++;return activeView}};
 return original.call(this,n.startsWith("@/")?path.join(process.cwd(),n.slice(2)):n,p,i);
};
process.env.ENGAGE_EMPLOYEE_ASSIST_URL="https://catapult-calling-fictional.vercel.app/api/employee-cat-assist";process.env.PORTAL_WRITE_SECRET="ZZTEST-not-a-secret";process.env.PVAS_SQL_EXISTING_RECORDS_ENABLED="1";
global.fetch=async(url,init)=>{const b=JSON.parse(init.body);calls.push(b);const verify=b.system.includes("INDEPENDENT SEMANTIC COMPLETENESS VERIFICATION");return {ok:true,text:async()=>JSON.stringify({text:b.mode!=="plan"&&knowledgeReply!==null?knowledgeReply:verify&&reviewer!==null?reviewer:reply})}};
const {parsePlan,planIntentProblem,identicalPlan,PLANNER_SYSTEM,verificationPrompt,canonicalRelativePeriod}=require("../lib/dashboard-cat/semantic.ts");
const {trustedPeriodClock,resolveGivingPeriod,recordedCents,executePeriodGiving,renderPeriodGiving}=require("../lib/dashboard-cat/period-giving.ts");
const {currentRecordProjection}=require("../lib/portal-v2/records-route.ts"),{buildReportRows}=require("../lib/portal-v2/report-route.ts");
const {dashboardAssistantRoute}=require("../lib/dashboard-cat/route.server.ts"),{NextRequest}=require("next/server");
const base=(over={})=>({operation:"periodGiving",scope:"all",period:{basis:"calendar",year:null},threshold:null,output:"both",groups:[],sort:[{field:"name",direction:"asc"}],offset:0,limit:25,...over});
const f=(field,op,value)=>({field,op,value}),group=(...filters)=>({mode:"and",filters});
const amount=(op,value)=>({op,amount:value});
const parse=p=>parsePlan(JSON.stringify(p));
assert.ok(parse(base()));
for(const invalid of [
 {...base(),fields:["name"]},{...base(),period:{basis:"weekly",year:2025}},{...base(),period:{basis:"calendar",year:2025,timezone:"x"}},{...base(),period:{basis:"calendar",year:"2025"}},
 {...base(),period:{basis:"calendar",year:1899}},{...base(),threshold:{op:"gte",amount:1000}},{...base(),threshold:amount("gte","1e3")},{...base(),threshold:amount("gte","1000.00\n")},
 {...base(),threshold:amount("gte","01.00")},{...base(),threshold:amount("gte","10000000000000.00")},{...base(),threshold:amount("between","1000.00")},{...base(),sort:[{field:"lifetime",direction:"desc"}]},
 {...base(),groups:[group(f("capacityMin","gte","500000"))]},{...base(),limit:26},{...base(),groups:Array.from({length:3},()=>group(...Array.from({length:5},()=>f("assigned","eq",true))))}
])assert.equal(parse(invalid),null,JSON.stringify(invalid));
assert.equal(identicalPlan(base(),base({threshold:amount("gt","1000.00")})),false);
const clock=trustedPeriodClock(new Date("2026-11-30T18:00:00Z"));
assert.equal(trustedPeriodClock(new Date("2026-01-01T07:59:59Z")).year,2025);
assert.equal(trustedPeriodClock(new Date("2026-01-01T08:00:00Z")).year,2026);
assert.equal(resolveGivingPeriod("jag",base({period:{basis:"calendar",year:null}}),clock).year,2025);
assert.equal(resolveGivingPeriod("jag",base({period:{basis:"fiscal",year:null}}),trustedPeriodClock(new Date("2026-07-01T06:59:59Z"))).year,2025);
assert.equal(resolveGivingPeriod("jag",base({period:{basis:"fiscal",year:null}}),trustedPeriodClock(new Date("2026-07-01T07:00:00Z"))).year,2026);
assert.match(resolveGivingPeriod("pvas",base({period:{basis:"fiscal",year:2026}}),clock).unavailable,/fiscal/);
// Boundary resolution uses the SAME clock as execution; never a source year.
for(const [instant,basis,year] of [
 ["2026-01-01T07:59:59Z","calendar",2024],["2026-01-01T08:00:00Z","calendar",2025],
 ["2026-07-01T06:59:59Z","fiscal",2025],["2026-07-01T07:00:00Z","fiscal",2026]
]){
 const c=trustedPeriodClock(new Date(instant)),question=basis==="fiscal"?"How many donors gave last fiscal year?":"How many donors gave last year?";
 const source=base({period:{basis,year},threshold:amount("gt","1000.00")});
 const canonical=canonicalRelativePeriod(source,question,c);
 assert.deepEqual(canonical,{...source,period:{basis,year:null}});
 assert.equal(source.period.year,year,"normalization never mutates candidate");
 assert.equal(resolveGivingPeriod("jag",canonical,c).year,year);
 const wrong=base({period:{basis,year:year-1}});
 assert.equal(canonicalRelativePeriod(wrong,question,c),wrong,"wrong year never repaired");
 assert.match(planIntentProblem(wrong,[question]),/relative period/);
}
for(const question of ["How many donors gave in calendar 2025?",'Show donors with notes containing "last year"',"How many donors gave last year in 2025?","How many donors gave last calendar year and last fiscal year?"]){
 const source=base({period:{basis:"calendar",year:2025}});
 assert.equal(canonicalRelativePeriod(source,question,clock),source,"explicit/quoted/contradictory request unchanged");
}
const relativeNull=base();assert.equal(canonicalRelativePeriod(relativeNull,"How many donors gave last year?",clock),relativeNull);
const advicePlan={operation:"knowledge"};assert.equal(canonicalRelativePeriod(advicePlan,"How many donors gave last year?",clock),advicePlan);
assert.match(verificationPrompt(base()),/Both 'last year'/);
assert.equal(recordedCents(0.01),BigInt(1));assert.equal(recordedCents(-1000.01),BigInt(-100001));assert.equal(recordedCents(1000.001),null);assert.equal(recordedCents(Infinity),null);assert.equal(recordedCents(Number.MAX_SAFE_INTEGER),null);
const update=(id,cptid,field,new_value)=>({id,cptid,field,new_value,old_value:null});
const histories={
 1:[["2025-01-01",999.99]],2:[["2025-02-01",1000]],3:[["2025-02-02",1000.01]],
 4:[["2025-06-30",600],["2025-07-01",600]],5:[["2025-01-01",1200],["2025-03-01",-1200]],
 6:[["2025-01-01",2000],["",100]],7:[],8:[["2025-02-30",1000]],9:[["2024-12-31",10000]],
 10:[["2025-12-31",1]],11:[["2026-01-01",500]],12:[["2024-02-29",12]],13:[["2025-01-01",-10]],
 14:[["2025-01-01",1500]],15:[["2025-01-01",1500]],16:[["2025-02-01",1500]]
};
const idx=(cptid)=>({cptid,name:`ZZTEST ${cptid}`,city:"Source",lifetime:1,gifts:1,largest:1,last:"",years:1,band:"",capMin:0,capacity:"F $500,000-$999,999"});
const index=Object.keys(histories).map(Number).map(idx);
const records=Object.fromEntries(index.map(r=>[r.cptid,{cptid:r.cptid,name:r.name,contact:{},portfolio:{solicitor:"ZZTEST Lead"},gifts:histories[r.cptid].map(([date,amount])=>({date,amount,stage:"Original source stage",type:"Original type"})),summary:{lifetime:1,gifts:1}}]));
const state={gifts:[{cptid:7,donor_name:"ZZTEST 7",kind:"gift",amount:900000,gift_date:"2025-01-01"}],prospects:[{cptid:100,full_name:"ZZTEST Manual"}],batches:[],updates:[update(1,14,"merged_into","15"),update(2,15,"merged_into","16"),update(3,13,"deleted","test"),update(4,7,"solicitor","")]};
const tracking={prospects:{2:{status:"Active"},4:{status:"Active"}}};
const makeView=(client="jag",data={asOf:"2026-11-30",index,records},st=state,tr=tracking)=>({data,state:st,tracking:tr,projection:currentRecordProjection(client,data,st,tr)});
const run=(p=base(),client="jag",view=makeView(client),canonical=true)=>executePeriodGiving(client,p,view,buildReportRows(view.data,view.state,view.tracking),clock,undefined,canonical);
let result=run();assert.equal(result.total,6);assert.equal(result.uncertain,2);assert.equal(result.noHistory,2);assert.ok(result.rows.some(r=>r.cptid===16&&r.cents===BigInt(450000)));assert.ok(!result.rows.some(r=>[5,6,7,8,13,14,15,100].includes(r.cptid)));
assert.equal(run(base({threshold:amount("gt","1000.00")})).total,3);
assert.equal(run(base({threshold:amount("gte","1000.00")})).total,4);
assert.equal(run(base({threshold:amount("lt","1000.00")})).total,2);
assert.equal(run(base({threshold:amount("eq","0.00")})).total,0);
assert.equal(run(base({threshold:amount("lte","0.00")})).total,0,"unknown/no history/refund-only never zero donors");
assert.equal(run(base({groups:[group(f("assigned","eq",true),f("status","eq","Active"))]})).total,2);
assert.equal(run(base({scope:"selected"})).clarify.includes("Open"),true);
assert.match(run(base({groups:[group(f("cptid","eq",100))]})).unavailable,/not zero giving/);
assert.match(run(base({groups:[group(f("cptid","eq",5))]})).total.toString(),/^0$/,"known zero-net history remains known, not unavailable");
assert.match(renderPeriodGiving("jag",base(),result),/not a complete donor count/);
assert.match(renderPeriodGiving("jag",base(),result),/not treated as zero/);
assert.match(renderPeriodGiving("jag",base(),result),/calendar 2025/);
assert.equal(run(base({period:{basis:"calendar",year:2024}})).rows.find(r=>r.cptid===12).cents,BigInt(1200));
for(const client of ["baq","imas"])assert.match(run(base(),client).unavailable,/Unavailable history is not zero/);
const pvasData={asOf:"2026-11-30",index:index.slice(0,3),records:{1:{cptid:1,name:"ZZTEST 1",years:[{year:2025,amount:500}],nativeGiftHistory:{records:[{amount:"999999.00"}]},givebutter:[{amount:999999}],gifts:[{date:"2025-01-01",amount:999999}]},2:{cptid:2,name:"ZZTEST 2",years:[{year:2025,amount:600}]},3:{cptid:3,name:"ZZTEST 3",years:[]}}};
const pvasState={...state,gifts:[],prospects:[],updates:[update(1,1,"merged_into","2")]};
const canonicalFields="fullName firstName middleName lastName street street2 city state zip phone phone2 email email2 spouseFirstName spouseMiddleName spouseLastName ask primarySolicitor secondarySolicitor phone3 phone4 dsRating wealthCapacity majorGiftScore realEstate stock status outcome".split(" ");
for(const row of pvasData.index){const profile={cptid:row.cptid,clientId:null,presence:{},fields:Object.fromEntries(canonicalFields.map(k=>[k,null])),extras:{},identity:{isProspect:false,deleted:false,deleteReason:null,mergedInto:row.cptid===1?2:null,version:0,createdBy:null,createdAt:null}};row._canonicalContact=profile;pvasData.records[row.cptid]._canonicalContact=profile;}
const pv=makeView("pvas",pvasData,pvasState,{prospects:{}});
result=run(base({threshold:amount("gt","1000.00")}),"pvas",pv);assert.equal(result.total,1);assert.equal(result.rows[0].cptid,2);assert.equal(result.rows[0].cents,BigInt(110000));assert.equal(result.noHistory,1);
assert.match(run(base(),"pvas",pv,false).unavailable,/legacy-mode/);
const largeIndex=Array.from({length:6001},(_,i)=>idx(i+1)),largeRecords=Object.fromEntries(largeIndex.map(r=>[r.cptid,{cptid:r.cptid,gifts:[{date:"2025-01-01",amount:1}]}]));
result=run(base({limit:1}),"jag",makeView("jag",{index:largeIndex,records:largeRecords},{...state,gifts:[],prospects:[],updates:[]},{prospects:{}}));assert.equal(result.total,6001);assert.equal(result.rows.length,1);assert.match(renderPeriodGiving("jag",base({limit:1}),result),/offset 1 explicitly/);
assert.equal(planIntentProblem(base({threshold:amount("gt","1000.00")}),["how manybdonors gave more than $1k last year?"]),null);
assert.match(planIntentProblem(base({threshold:amount("gte","1000.00")}),["How many donors gave more than $1k last year?"]),/exact numeric/);
assert.match(planIntentProblem(base({period:{basis:"calendar",year:2025},threshold:amount("gt","2025.00")}),["How many donors gave more than $1k in 2025?"]),/exact numeric/);
assert.match(planIntentProblem(base({period:{basis:"calendar",year:2024}}),["How many donors gave in 2025?"]),/explicit year/);
assert.equal(planIntentProblem(base({period:{basis:"calendar",year:2025},threshold:amount("gt","1000.00"),groups:[group(f("capacityMin","gte",500000))]}),["How many donors with capacity at least $500k gave more than $1k in 2025?"]),null);
assert.match(planIntentProblem(base({period:{basis:"calendar",year:2025},threshold:amount("gt","1000.00"),groups:[group(f("capacityMin","gte",500000))]}),["How many donors with capacity at least $1m gave more than $1k in 2025?"]),/numeric comparison/);
assert.match(planIntentProblem(base({period:{basis:"calendar",year:2024}}),["How many donors gave last year?"]),/relative period/);
assert.match(planIntentProblem(base({period:{basis:"fiscal",year:2025}}),["How many donors gave last fiscal year?"]),/relative period/);
assert.equal(planIntentProblem(base({period:{basis:"fiscal",year:null}}),["How many donors gave last fiscal year?"]),null);
assert.match(planIntentProblem(base(),["How many donors gave last year in 2024?"]),/choose one explicit year/);
assert.equal(planIntentProblem(base({period:{basis:"calendar",year:2025},groups:[group(f("notes","contains","over $1000"))]}),['Calendar 2025 donors with notes containing "over $1000"']),null);
assert.equal(planIntentProblem(base({period:{basis:"calendar",year:2025},groups:[group(f("notes","contains","cash received over $1000"))]}),['Calendar 2025 donors with notes containing "cash received over $1000"']),null);
assert.match(planIntentProblem(base({threshold:amount("gt","1000.00")}),["How many donors gave more than $1,000 in verified cash received last year?"]),/classification/);
for(const question of ["Count donors with paid cash last year","Count pledge-only donors last year","Count outstanding giving last year","Count single-gift donors last year","Count donors with an individual gift last year"])
 assert.match(planIntentProblem(base(),[question]),/classification/);
for(const followup of ["Who are they?","At least $1k instead"]){
 assert.match(planIntentProblem(base({threshold:amount("gte","1000.00")}),["How many donors gave verified cash last year?",followup]),/preceding donor-period/);
 assert.match(planIntentProblem(base({threshold:amount("gte","1000.00")}),["How many donors made a single gift last year?",followup]),/preceding donor-period/);
}
assert.equal(planIntentProblem(base(),["How many donors gave verified cash last year?","How do I train board members?","How many donors gave recorded historical giving last year?"]),null);
assert.equal(planIntentProblem(base(),["How should we discuss cash giving with board members?","How many donors gave last year?"]),null);
assert.equal(planIntentProblem({operation:"knowledge"},["How many donors gave verified cash last year?","How do I train board members?"]),null);
assert.match(planIntentProblem({operation:"query",scope:"all",output:"rows",fields:["name"],groups:[group(f("campaignReceived","gt",1000))],sort:[],offset:0,limit:25},["How many assigned donors with capacity at least $500k gave more than $1k in calendar 2025?"]),/historical year condition/);
const lastDateQuery={operation:"query",scope:"all",output:"rows",fields:["name","last"],groups:[group(f("last","contains","2025"))],sort:[{field:"last",direction:"asc"}],offset:0,limit:25};
assert.ok(parse(lastDateQuery));assert.equal(planIntentProblem(lastDateQuery,["Which prospects last gave in 2025?"]),null);
const {executePlan}=require("../lib/dashboard-cat/semantic.ts");
assert.deepEqual(executePlan(lastDateQuery,[{cptid:1,name:"ZZTEST",last:"12/31/2025"},{cptid:2,name:"ZZTEST",last:"2026-01-01"}]).rows.map(r=>r.cptid),[1]);
const namedDetails={...lastDateQuery,operation:"details",fields:["name","lifetime"],groups:[group(f("name","eq","ZZTEST Giving in 2025 Foundation"))]};
assert.ok(parse(namedDetails));assert.equal(planIntentProblem(namedDetails,["Show lifetime giving for ZZTEST Giving in 2025 Foundation"]),null);
assert.match(planIntentProblem(base({threshold:amount("eq","0.00")}),["Who gave zero last year?"]),/net-positive/);
assert.match(planIntentProblem(base({offset:1}),["Next page"]),/offset/);
const user=content=>({role:"user",content}),assistant=content=>({role:"assistant",content});
const {intentFraming}=require("../lib/dashboard-cat/service.server.ts");
const framed=intentFraming([user("Old annual question"),assistant("PRIVATE ANSWER"),user("How do I train board members?")]);
assert.match(framed,/"activeUserTurn":2/);assert.match(framed,/"latestRequest":"How do I train board members\?"/);assert.match(framed,/"priorUserIntentTurns":1/);assert.doesNotMatch(framed,/PRIVATE ANSWER|Old annual question/);
const longest="\n".repeat(2000);assert.ok(intentFraming([user(longest)]).length<5000,"quoted active request stays below existing system limit with contract; message itself remains unchanged");
// Conservative full-system envelope, not only the manifest: every accepted
// current user character can JSON-escape to six characters; a parsed plan's
// original JSON is capped at6000 by parsePlan. Include the largest ID hint.
const worstFraming=intentFraming(Array.from({length:10},()=>user("\u0001".repeat(2000))));
assert.equal(JSON.stringify("\u0001".repeat(2000)).length,12002);
const worstSuffix=`\n${clock.context}\nCurrent employee dashboard: WCBHC. Current selectedRecordId: ${Number.MAX_SAFE_INTEGER}.\n${worstFraming}`;
const worstPlannerSystem=PLANNER_SYSTEM.length+worstSuffix.length;
const worstVerifierSystem=verificationPrompt(base()).length-JSON.stringify(base()).length+6000+worstSuffix.length;
assert.ok(worstPlannerSystem<=39000);assert.ok(worstVerifierSystem<=39000);
console.log(`PASS full-system bound: planner ${worstPlannerSystem}, verifier upper bound ${worstVerifierSystem} <=39000, including2000 six-character escapes,10user turns,maximum safe selected ID and maximum parsed candidate.`);
const req=(messages)=>new NextRequest("https://fictional.test/api/jag-data-assistant",{method:"POST",headers:{origin:"https://fictional.test","content-type":"application/json"},body:JSON.stringify({messages})});
(async()=>{
 for(const client of ["jag","csnf","wcbhc","pvas","baq","imas"]){
  activeView=client==="pvas"?pv:makeView(client);reply=JSON.stringify(base());reviewer=null;
  const route=dashboardAssistantRoute(client,async()=>true,(c,b)=>require("../lib/dashboard-cat/service.server.ts").answerDashboardQuestion(c,b,50000,new Date("2026-11-30T18:00:00Z")));
  const before=reads,response=await route.POST(req([user("How many donors gave last year?")]));assert.equal(response.status,200);const body=await response.json();
  assert.equal(reads,before+1,"exactly one fresh current view");
  if(["baq","imas"].includes(client))assert.match(body.answer,/Unavailable history is not zero/);else assert.match(body.answer,/calendar 2025/);
  assert.equal(calls.at(-1).mode,"plan");assert.match(calls.at(-1).system,/Trusted current Pacific date: 2026-11-30/);assert.match(calls.at(-2).system,/Trusted current Pacific date: 2026-11-30/);
 }
 activeView=makeView();reply=JSON.stringify(base({threshold:amount("gt","1000.00")}));const route=dashboardAssistantRoute("jag",async()=>true,(c,b)=>require("../lib/dashboard-cat/service.server.ts").answerDashboardQuestion(c,b,50000,new Date("2026-11-30T18:00:00Z")));
 const answer=await(await route.POST(req([user("How many donors gave last year?"),assistant("FOREIGN FACT"),user("how do you train board members?"),assistant("FOREIGN GUIDANCE"),user("how manybdonors gave more than $1k last year?")]))).json();
 assert.match(answer.answer,/3 confirmed donors/);assert.doesNotMatch(JSON.stringify(calls.at(-1)),/FOREIGN FACT|FOREIGN GUIDANCE|ZZTEST 1/);
 assert.match(calls.at(-1).system,/"latestRequest":"how manybdonors gave more than \$1k last year\?"/);
 assert.deepEqual(calls.at(-1).messages.map(m=>m.content),["how manybdonors gave more than $1k last year?"],"new data questions use latest intent; only signed server state carries filters");
 // Reproduce the genuine production plan: correct explicit resolution of "last year".
 reply=JSON.stringify(base({period:{basis:"calendar",year:2025},threshold:amount("gt","1000.00")}));reviewer=JSON.stringify(base({threshold:amount("gt","1000.00")}));
 const relativeBefore=reads,relativeCalls=calls.length;
 const relative=await(await route.POST(req([user("How many donors gave more than $1k last year?")]))).json();
 assert.match(relative.answer,/3 confirmed donors/,"clock-equivalent relative plan must not fail strict-null guard");
 assert.equal(reads,relativeBefore+1,"one fresh read after canonical review");
 assert.equal(JSON.parse(calls[relativeCalls+1].system.split("PROPOSED PLAN DATA:\n")[1].split("\nTrusted current Pacific date:")[0]).period.year,null,"independent reviewer sees canonical relative plan");
 for(const [period,question] of [
  [{basis:"calendar",year:2024},"How many donors gave more than $1k last year?"],
  [{basis:"fiscal",year:2025},"How many donors gave more than $1k last year?"],
  [{basis:"calendar",year:2025},"How many donors gave more than $1k last year in 2025?"],
  [{basis:"calendar",year:2025},"How many donors gave more than $1k last calendar year and last fiscal year?"]
 ]){
  reply=JSON.stringify(base({period,threshold:amount("gt","1000.00")}));const beforeWrong=reads;
  const denied=await(await route.POST(req([user(question)]))).json();assert.match(denied.answer,/No dashboard data query was executed/);assert.equal(reads,beforeWrong);
 }
 reply=JSON.stringify(base({period:{basis:"calendar",year:2025},threshold:amount("gt","1000.00")}));
 reviewer=JSON.stringify(base({period:{basis:"calendar",year:2024},threshold:amount("gt","1000.00")}));
 const disagreementBefore=reads;
 assert.match((await(await route.POST(req([user("How many donors gave more than $1k last year?")]))).json()).answer,/did not confirm/);
 assert.equal(reads,disagreementBefore,"canonicalization does not excuse changed reviewer year");reviewer=null;
 reply=JSON.stringify(base({period:{basis:"calendar",year:2025},threshold:amount("gte","1000.00")}));
 const strictBefore=reads;assert.match((await(await route.POST(req([user("How many donors gave more than $1k last year?")]))).json()).answer,/exact numeric/);assert.equal(reads,strictBefore);
 const adviceBefore=reads;reply=JSON.stringify({operation:"knowledge"});knowledgeReply="Train board members with role clarity, practice and coaching.";
 const advice=await(await route.POST(req([user("How many donors gave last year?"),assistant("PRIVATE RECORD FACT"),user("how do you train board members?")]))).json();
 assert.match(advice.answer,/role clarity/);assert.equal(reads,adviceBefore,"standalone advice never reads annual data");assert.equal(calls.at(-1).mode,undefined);assert.doesNotMatch(JSON.stringify(calls.at(-1)),/PRIVATE RECORD FACT/);assert.match(calls.at(-2).system,/"latestRequest":"how do you train board members\?"/);knowledgeReply=null;
 reply=JSON.stringify(base({period:{basis:"calendar",year:2025},groups:[group(f("cptid","eq",2))],output:"rows"}));
 const detailBefore=reads,annualDetail=await(await route.POST(req([user("List the cumulative recorded giving in calendar 2025 for CPTID 2.")]))).json();
 assert.equal(reads,detailBefore+1);assert.match(annualDetail.answer,/\$1,000\.00/);assert.match(annualDetail.answer,/CPTID 2/);assert.match(annualDetail.answer,/calendar 2025/);
 reply=JSON.stringify(base({threshold:amount("gte","1000.00")}));
 const inclusiveBefore=reads,inclusive=await(await route.POST(req([user("How many donors gave at least $1,000 last year, and who are they?")]))).json();
 assert.equal(reads,inclusiveBefore+1,"complete inclusive restatement gets one fresh read; signed refinement has its own focused gate");assert.match(inclusive.answer,/4 confirmed donors/);assert.match(inclusive.answer,/ZZTEST 2/);
 activeView=pv;reply=JSON.stringify(base({period:{basis:"fiscal",year:2026}}));
 const pvRoute=dashboardAssistantRoute("pvas",async()=>true,(c,b)=>require("../lib/dashboard-cat/service.server.ts").answerDashboardQuestion(c,b,50000,new Date("2026-11-30T18:00:00Z")));
 const fiscal=await(await pvRoute.POST(req([user("How many donors gave in FY2026?")]))).json();assert.match(fiscal.answer,/fiscal|FY/i);assert.doesNotMatch(fiscal.answer,/explicit year/);activeView=makeView();reply=JSON.stringify(base({threshold:amount("gt","1000.00")}));
 const before=reads;reviewer=JSON.stringify(base({threshold:amount("gte","1000.00")}));assert.match((await(await route.POST(req([user("how manybdonors gave more than $1k last year?")]))).json()).answer,/did not confirm/);assert.equal(reads,before);
 reviewer=null;assert.match((await(await route.POST(req([user("How many donors gave more than $1,000 in verified cash received last year?")]))).json()).answer,/classification/);assert.equal(reads,before,"unsupported classification never reads even if provider agrees");
 assert.match((await(await route.POST(req([user("How many donors gave verified cash last year?"),user("Who are they?")]))).json()).answer,/no current verified query/i);assert.equal(reads,before,"unsigned followup cannot erase unsupported classification");
 assert.equal((await dashboardAssistantRoute("jag",async()=>false).POST(req([user("How many donors gave last year?")]))).status,401);
 reviewer=null;let auth=0;assert.equal((await dashboardAssistantRoute("jag",async()=>++auth===1).POST(req([user("how manybdonors gave more than $1k last year?")]))).status,401);
 console.log("PASS periodGiving strict schema/guards; cents/boundaries/netpositive/unknowns; Pacific/calendar/FY; actual merge/delete/manual/full6001 projection; CYG-only native/GB exclusion; all-six authenticated route + one fresh read; typo/history/user-only/privacy/verifier/auth-expiry.");
})().catch(e=>{console.error(e);process.exitCode=1});
