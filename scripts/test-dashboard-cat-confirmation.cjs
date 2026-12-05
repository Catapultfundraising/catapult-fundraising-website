// Fictional current owners + real auth/HTTP route; zero live network or data writes.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript"),{createHmac}=require("node:crypto");
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
let reads=0,calls=[],reply=null,changed=false;
const original=Module._load;
Module._load=function(n,p,i){
 if(n==="server-only")return {};
 if(n==="@/lib/portal-v2/dashboard-export.server")return {readCurrentDashboardExportView:async client=>{
  reads++;const {currentRecordProjection}=require("../lib/portal-v2/records-route.ts");
  const amounts=[changed?1000:999.99,1000,1000.01,2000];
  const index=amounts.map((amount,i)=>({cptid:i+1,name:`ZZTEST Donor ${i+1}`,lifetime:amount,gifts:1,largest:amount,last:"2025-03-01",years:1,band:"",capMin:0,capacity:["$499,999","$500,000","$500,001","Unknown"][i]}));
  const records=Object.fromEntries(index.map((r,i)=>[r.cptid,{cptid:r.cptid,name:r.name,contact:{},gifts:[{date:"2025-03-01",amount:amounts[i]}],years:[{year:2025,amount:amounts[i]}]}]));
  const data={asOf:"2026-11-30",index,records},state={gifts:[],prospects:[],updates:[],batches:[]},tracking={prospects:{}};
  return {data,state,tracking,projection:currentRecordProjection(client,data,state,tracking)};
 }};
 return original.call(this,n.startsWith("@/")?path.join(process.cwd(),n.slice(2)):n,p,i);
};
process.env.PORTAL_WRITE_SECRET="ZZTEST-confirmation-signing-material-only";
process.env.ENGAGE_EMPLOYEE_ASSIST_URL="https://catapult-calling-fictional.vercel.app/api/employee-cat-assist";
for(const c of ["JAG","CSNF","PVAS","WCBHC","BAQ","IMAS"]){process.env[c+"_DATA_PASSWORD"]="ZZTEST-"+c;process.env[c+"_DATA_AUTH_SECRET"]="ZZTEST-"+c+"-auth";}
global.fetch=async(url,init)=>{const b=JSON.parse(init.body);calls.push(b);return {ok:true,text:async()=>JSON.stringify({text:b.mode==="plan"?JSON.stringify(reply):"ZZTEST Board training: orientation, practice and coaching."})}};
const {NextRequest}=require("next/server"),{dashboardAssistantRoute}=require("../lib/dashboard-cat/route.server.ts");
const {answerDashboardQuestion}=require("../lib/dashboard-cat/service.server.ts");
const {amendCarriedPlan,reviewCarriedPlan,freezeCarriedPlan,amendmentDollars}=require("../lib/dashboard-cat/followup.ts");
const {signCatIntent,verifyCatIntent,catAuthProof,CAT_NONCE_COOKIE,newCatNonce,CAT_PROPOSAL_TTL}=require("../lib/dashboard-cat/followup.server.ts");
const {parseAssistantRequest,packAssistantRequest,MAX_BODY_BYTES,boundedJson}=require("../lib/dashboard-cat/protocol.ts");
const {trustedPeriodClock}=require("../lib/dashboard-cat/period-giving.ts");
const clock=trustedPeriodClock(new Date("2026-11-30T20:00:00Z"));
const period=(over={})=>({operation:"periodGiving",scope:"all",period:{basis:"calendar",year:null},threshold:{op:"gt",amount:"1000.00"},output:"count",groups:[],sort:[{field:"name",direction:"asc"}],offset:0,limit:25,...over});
const query=(over={})=>({operation:"query",scope:"all",output:"count",fields:["name","capacityMin"],groups:[{mode:"and",filters:[{field:"capacityMin",op:"gt",value:500000}]}],sort:[{field:"name",direction:"asc"}],offset:0,limit:25,...over});
const fixed=freezeCarriedPlan("jag",period(),clock),who="At least $1,000 instead, and who are they?";
assert.equal(amendmentDollars("$1k"),"1000.00");assert.equal(amendmentDollars("$1,000.01"),"1000.01");assert.equal(amendmentDollars("$1,00"),null);assert.equal(amendmentDollars("$0.001"),null);
for(const text of [who,"at least $1k instead, and list their names","Annual recorded giving at least $1,000 instead, and who are they?"]){
 const r=amendCarriedPlan(fixed,text);assert.equal(r.plan.threshold.op,"gte");assert.equal(r.plan.output,"both");assert.equal(r.plan.period.year,2025);
}
for(const text of ["At least $1k but only opted-in donors","At least $1k instead and only Active","At least $1k instead, and notes containing email","Find notes containing 'at least $1k'","'at least $1k'","Include people who gave exactly $1,000 too but only Active"]){
 assert.ok(amendCarriedPlan(fixed,text).clarify,text);
}
const boundary=amendCarriedPlan(fixed,"Include people who gave exactly $1,000 too");
assert.equal(boundary.plan.threshold.op,"gte");assert.notEqual(boundary.plan.threshold.op,"eq");
assert.equal(amendCarriedPlan({...fixed,threshold:{op:"lt",amount:"1000.00"}},"Include people who gave exactly $1,000 too").plan.threshold.op,"lte");
assert.ok(amendCarriedPlan(fixed,"Include people who gave exactly $2,000 too").clarify);
assert.ok(amendCarriedPlan({...fixed,threshold:{op:"gte",amount:"1000.00"}},"Include people who gave exactly $1,000 too").clarify);
assert.ok(amendCarriedPlan({...fixed,threshold:{op:"gt",amount:"0.00"}},"Include people who gave exactly $0 too").clarify);
const compound={...fixed,groups:[{mode:"and",filters:[{field:"capacityMin",op:"gte",value:500000},{field:"status",op:"eq",value:"Active"}]},{mode:"or",filters:[{field:"solicitor",op:"eq",value:"ZZTEST Lead"},{field:"solicitor2",op:"eq",value:"ZZTEST Lead"}]}]};
assert.ok(amendCarriedPlan(compound,who).clarify,"multiple numeric targets are not guessed");
const explicit=amendCarriedPlan(compound,"Annual giving at least $1k instead, and who are they?");
assert.equal(explicit.plan.threshold.op,"gte");assert.deepEqual(explicit.plan.groups,compound.groups);
const review=reviewCarriedPlan("jag",explicit.plan);
for(const word of ["calendar 2025", "2025-01-01", "2026-01-01", "positive net", "Missing", "at least $1,000.00", "recorded giving capacity of $500,000 or more", "status exactly \"Active\"", "(either primary solicitor exactly \"ZZTEST Lead\" or secondary solicitor exactly \"ZZTEST Lead\")"])assert.ok(review.includes(word),word);
const selectedReview=reviewCarriedPlan("jag",{...fixed,scope:"selected"},42);assert.match(selectedReview,/prospect you have open \(CPTID 42\)/);
const repeated=query({groups:[{mode:"and",filters:[{field:"capacityMin",op:"gt",value:500000},{field:"capacityMin",op:"lt",value:1000000}]}]});
assert.ok(amendCarriedPlan(repeated,"Capacity at least $500k instead").clarify);
assert.ok(amendCarriedPlan({...query(),limit:26},"Who are they?").clarify,"names-only result is independently schema parsed");
assert.ok(amendCarriedPlan(query({fields:["capacityMin"]}),"Who are they?").plan.fields.includes("name"));
const jar={},clientName=c=>c[0].toUpperCase()+c.slice(1);
async function auth(c){const m=require(`../lib/${c}-data-auth.ts`);return {name:m[`${c.toUpperCase()}_DATA_COOKIE`],value:await m[`${c}DataCookieValue`](),valid:m[`is${clientName(c)}DataAuthed`]};}
const user=content=>({role:"user",content}),assistant=content=>({role:"assistant",content});
const request=(c,body,extra={})=>new NextRequest(`https://fictional.test/api/${c}-data-assistant`,{method:"POST",headers:{origin:"https://fictional.test","content-type":"application/json",cookie:jar[c]??"",...extra},body:JSON.stringify(body)});
function storeNonce(c,response){const s=response.headers.get("set-cookie");if(!s)return;assert.match(s,new RegExp(`Path=/api/${c}-data-assistant`));assert.match(s,/HttpOnly/i);assert.match(s,/Secure/);assert.match(s,/SameSite=strict/i);const m=new RegExp(`${CAT_NONCE_COOKIE}=([^;]+)`).exec(s);assert.ok(m);jar[c]+=`; ${CAT_NONCE_COOKIE}=${m[1]}`;}
const routeFor=(c,a)=>dashboardAssistantRoute(c,a.valid,(c,b)=>answerDashboardQuestion(c,b,50_000,new Date("2026-11-30T20:00:00Z")));
const post=async(route,c,body)=>{const r=await route.POST(request(c,body));storeNonce(c,r);return {status:r.status,body:await r.json()};};
(async()=>{
 const a=await auth("jag");jar.jag=`${a.name}=${a.value}; analytics=ZZTEST-ignored`;
 const route=routeFor("jag",a);
 reply=period({threshold:null});let r=await post(route,"jag",{messages:[user("How many donors gave last year?")]});assert.equal(r.status,200);assert.ok(r.body.contextToken);
 const first=r.body.contextToken,nonce=/__Secure-catapult_cat_context=([^;]+)/.exec(jar.jag)[1];
 let before=reads,models=calls.length;reply={operation:"knowledge"};
 r=await post(route,"jag",{messages:[user("how do you train board members?")],contextToken:first});assert.match(r.body.answer,/Board training/);assert.equal(r.body.contextToken,null);assert.equal(reads,before);
 reply=period();r=await post(route,"jag",{messages:[user("How many donors gave last year?"),assistant("PRIVATE OLD FACT"),user("how do you train board members?"),user("how manybdonors gave more than $1k last year?")]});
 assert.equal(r.status,200);assert.ok(r.body.contextToken);assert.match(r.body.answer,/2 donors/);
 assert.deepEqual(calls.at(-1).messages,[user("how manybdonors gave more than $1k last year?")]);assert.doesNotMatch(JSON.stringify(calls.at(-1)),/PRIVATE OLD FACT/);
 const context=r.body.contextToken;
 before=reads;models=calls.length;
 r=await post(route,"jag",{messages:[user(who)],contextToken:context});
 assert.equal(r.status,200);assert.ok(r.body.proposal);assert.equal(reads,before);assert.equal(calls.length,models,"proposal never calls model, even when mock would still return stalegt");
 assert.match(r.body.proposal.review,/at least \$1,000.00/);assert.match(r.body.proposal.review,/calendar 2025/);assert.doesNotMatch(r.body.proposal.review,/ZZTEST Donor/);
 const binding={client:"jag",proof:await catAuthProof(request("jag",{messages:[user("x")]}),"jag"),nonce};
 assert.equal(await catAuthProof(request("jag",{messages:[user("x")]},{cookie:jar.jag+"; different_analytics=value"}),"jag"),binding.proof,"unrelated cookies do not affect binding");
 assert.equal(verifyCatIntent(r.body.proposal.token,"read-proposal",binding).threshold.op,"gte");
 const proposal=r.body.proposal.token;
 changed=true;r=await post(route,"jag",{action:"confirm",proposalToken:proposal});
 assert.equal(r.status,200);assert.equal(reads,before+1);assert.equal(calls.length,models);assert.match(r.body.answer,/4 donors/);assert.match(r.body.answer,/ZZTEST Donor 1/);
 assert.equal(verifyCatIntent(r.body.contextToken,"intent-context",binding).threshold.op,"gte");
 changed=false;before=reads;models=calls.length;
 for(const text of ["At least $1k but only opted-in donors","At least $1k instead and only Active","Find notes containing 'at least $1k'"]){
  const v=await post(route,"jag",{messages:[user(text)],contextToken:context});assert.match(v.body.answer,/clarify/i);assert.equal(reads,before);assert.equal(calls.length,models);
 }
 r=await post(route,"jag",{messages:[user("Include people who gave exactly $1,000 too")],contextToken:context});
 assert.equal(verifyCatIntent(r.body.proposal.token,"read-proposal",binding).threshold.op,"gte");assert.equal(reads,before);assert.equal(calls.length,models);
 for(const b of [{action:"confirm",proposalToken:context},{action:"confirm",proposalToken:proposal,recordId:2},{messages:[user(who)],contextToken:proposal},{action:"confirm",proposalToken:proposal.slice(0,-1)+"!"},{action:"confirm",proposalToken:proposal,plan:fixed}]){
  const x=await post(route,"jag",b);assert.ok([400,409].includes(x.status));assert.equal(reads,before);assert.equal(calls.length,models);
 }
 const nonceBinding={...binding,nonce:newCatNonce()},now=Date.now();
 assert.equal(verifyCatIntent(proposal,"read-proposal",nonceBinding),null);assert.equal(verifyCatIntent(proposal,"read-proposal",{...binding,client:"csnf"}),null);assert.equal(verifyCatIntent(proposal,"read-proposal",{...binding,proof:"other"}),null);
 const signed=signCatIntent("read-proposal",fixed,binding,now);assert.ok(signed);assert.equal(verifyCatIntent(signed.token,"read-proposal",binding,now+CAT_PROPOSAL_TTL),null);assert.equal(verifyCatIntent(signed.token,"read-proposal",binding,now-1),null);
 // Valid-MAC adversarial payloads still fail independent schema/time checks.
 const originalPayload=JSON.parse(Buffer.from(signed.token.split(".")[0],"base64url").toString());
 const forge=p=>{const encoded=Buffer.from(JSON.stringify(p)).toString("base64url");return encoded+"."+createHmac("sha256",process.env.PORTAL_WRITE_SECRET).update("catapult/employee-cat-followup/v1\nsignature\n"+encoded).digest("base64url");};
 for(const p of [{...originalPayload,extra:true},{...originalPayload,expiresAt:now},{...originalPayload,expiresAt:now+CAT_PROPOSAL_TTL+1},{...originalPayload,issuedAt:now+1},{...originalPayload,plan:{...fixed,client:"foreign"}},{...originalPayload,plan:{operation:"knowledge"}}])assert.equal(verifyCatIntent(forge(p),"read-proposal",binding,now),null);
 const yearEnd=trustedPeriodClock(new Date("2027-01-01T07:59:59Z")),frozen=freezeCarriedPlan("jag",period(),yearEnd),cross=signCatIntent("read-proposal",frozen,binding,now);
 assert.equal(frozen.period.year,2025);assert.equal(verifyCatIntent(cross.token,"read-proposal",binding,now+120000).period.year,2025);
 assert.match(reviewCarriedPlan("jag",frozen),/calendar 2025/);
 const saved=process.env.PORTAL_WRITE_SECRET;delete process.env.PORTAL_WRITE_SECRET;assert.equal(signCatIntent("read-proposal",fixed,binding),null);assert.equal(verifyCatIntent(proposal,"read-proposal",binding),null);process.env.PORTAL_WRITE_SECRET=saved;
 // Byte-packed state and newest question are not truncated, even six-char escapes.
 const hugeToken="a".repeat(5955)+"."+"b".repeat(43),latest="\u0001".repeat(2000),packed=packAssistantRequest({messages:[...Array.from({length:9},()=>user("x".repeat(2000))),user(latest)],contextToken:hugeToken});
 assert.ok(Buffer.byteLength(packed)<=MAX_BODY_BYTES);const packedBody=JSON.parse(packed);assert.equal(packedBody.contextToken,hugeToken);assert.equal(packedBody.messages.at(-1).content,latest);assert.ok(packedBody.messages.length<10);assert.ok(parseAssistantRequest(packedBody));
 await assert.rejects(()=>boundedJson(new Request("https://fictional.test",{method:"POST",body:"x".repeat(MAX_BODY_BYTES+1)})));
 assert.equal(parseAssistantRequest({action:"confirm",proposalToken:proposal,messages:[user("yes")]}),null);
 const over={...fixed,groups:Array.from({length:4},()=>({mode:"and",filters:Array.from({length:3},()=>({field:"notes",op:"contains",value:"界".repeat(160)}))}))};assert.equal(signCatIntent("intent-context",over,binding),null,"too-large carry rejected, not truncated");
 const oversizedRoute=dashboardAssistantRoute("jag",a.valid,async()=>({answer:"ZZTEST complete result is not truncated.",limited:false,verifiedIntent:over}));
 const oversized=await post(oversizedRoute,"jag",{messages:[user("A complete new query with many conditions")]});assert.equal(oversized.body.carryUnavailable,true);assert.equal(oversized.body.contextToken,null);assert.match(oversized.body.answer,/not truncated/);
 const unbound=await dashboardAssistantRoute("jag",async()=>true,async()=>({answer:"ZZTEST authorized fixture result",limited:false,verifiedIntent:fixed})).POST(new NextRequest("https://fictional.test/api/jag-data-assistant",{method:"POST",headers:{origin:"https://fictional.test","content-type":"application/json"},body:JSON.stringify({messages:[user("A complete new question")]})}));
 assert.equal((await unbound.json()).carryUnavailable,true,"a successful result without a recognized binding explicitly discloses unavailable carry");
 // Every shared employee route uses the same signed-proposal/fresh-execution path.
 for(const c of ["jag","csnf","pvas","wcbhc","baq","imas"]){
  const a=await auth(c);jar[c]=`${a.name}=${a.value}`;const rt=routeFor(c,a);reply=query();
  let x=await post(rt,c,{messages:[user("How many prospects have capacity over $500k?")]});assert.ok(x.body.contextToken,c);
  const n=reads,m=calls.length;
  x=await post(rt,c,{messages:[user("At least $500k instead, and who are they?")],contextToken:x.body.contextToken});assert.ok(x.body.proposal,c);assert.equal(reads,n);assert.equal(calls.length,m);
  x=await post(rt,c,{action:"confirm",proposalToken:x.body.proposal.token});assert.equal(x.status,200);assert.equal(reads,n+1);assert.equal(calls.length,m);assert.match(x.body.answer,/2 prospects/);
 }
 // Final auth denial returns no results/context even after an authorized read.
 let checks=0;const denied=dashboardAssistantRoute("jag",async req=>++checks===1&&await a.valid(req),(c,b)=>answerDashboardQuestion(c,b,50000,new Date("2026-11-30T20:00:00Z")));reply=query();
 r=await post(denied,"jag",{messages:[user("Capacity over $500k")]});assert.equal(r.status,401);assert.equal(r.body.contextToken,undefined);assert.doesNotMatch(JSON.stringify(r.body),/ZZTEST Donor/);
 console.log("PASS confirmation: exact4turn gt→gte before review; include-exact-boundary gt→gte/lt→lte; no dropped clauses/literals; full ANDOR review; typed/purpose/auth/browser/client/selection/TTL/rollover/size fences; no model/read proposing; zero-model one fresh confirm read; all-six real-auth route composition; no unsigned-history carry.");
})().catch(e=>{console.error(e);process.exitCode=1});
