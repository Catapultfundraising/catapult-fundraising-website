// Offline composed actual exports only. All identities/settings/providers are fictional.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript"),Module=require("node:module"),crypto=require("node:crypto");
const web=process.cwd(),backend=process.env.CP_BACKEND_FIXTURE_ROOT;if(!backend)throw Error("exact backend fixture required");
let packagePolicies=false;
let session=null,store,surveyApproval=null,checkoutApproval=null,clock=1900000000000;
const load=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
Module._load=function(n,p,main){
 if(n==="server-only")return {};
 const b=p?.filename.startsWith(backend);
 if(b&&n==="next/server")n=require.resolve(n,{paths:[web]});
 if(b&&n==="@/lib/db")return {getDb:()=>({kind:"memory"})};
 if(b&&n==="@/lib/db/mssql")return {q:()=>{throw Error("SQL forbidden")},qOnce:()=>{throw Error("SQL forbidden")}};
 if(n==="@/lib/campaign-platform/server"||(n==="./server"&&p?.filename.startsWith(path.join(web,"lib/campaign-platform"))))return {getStore:async()=>store,currentSession:async()=>session};
 if(n.endsWith("survey-delivery-policy.server")){const actual=load.call(this,path.join(b?backend:web,"lib/campaign-platform/survey-delivery-policy.server.ts"),p,main);return {...actual,reviewedSurveyDeliveryApproval:()=>packagePolicies?actual.reviewedSurveyDeliveryApproval():surveyApproval};}
 if(n.endsWith("checkout-policy.server")){const actual=load.call(this,path.join(b?backend:web,"lib/campaign-platform/checkout-policy.server.ts"),p,main);return {...actual,reviewedCheckoutApproval:()=>packagePolicies?actual.reviewedCheckoutApproval():checkoutApproval};}
 if(n.startsWith("@/"))n=path.join(b?backend:web,n.slice(2));
 return load.call(this,n,p,main);
};
const realNow=Date.now;Date.now=()=>clock;
Object.assign(process.env,{PORTAL_WRITE_SECRET:"fictional-delivery-store-secret-only",ENGAGE_CAMPAIGN_URL:"https://backend.example.invalid/api/campaign-platform",VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"feat/campaign-platform-store",VERCEL_GIT_COMMIT_SHA:"b".repeat(40),VERCEL_BRANCH_URL:"backend.example.vercel.app",LAUNCH_STRIPE_TEST_SECRET_KEY:"sk_test_fictional",LAUNCH_STRIPE_TEST_WEBHOOK_SECRET:"whsec_fictional"});
const post=require(path.join(backend,"app/api/campaign-platform/route.ts")).POST;
const cp=require(path.join(backend,"lib/campaignPlatform.ts"));
const {EngageStore}=require(path.join(web,"lib/campaign-platform/engage-store.ts"));
const {dispatchReviewedSurvey}=require(path.join(web,"lib/campaign-platform/survey-delivery.server.ts"));
const {TestCheckoutRuntime}=require(path.join(backend,"lib/campaign-platform/checkout-runtime.server.ts"));
const {verifyTestCheckoutEvent}=require(path.join(backend,"lib/campaign-platform/checkout-stripe.server.ts"));
const {parseServiceRegistry,servicesId}=require(path.join(backend,"lib/campaign-platform/services-model.ts"));
const {aclId}=require(path.join(backend,"lib/campaign-platform/access-model.ts"));
const owner={email:"deliveryowner@example.invalid",tenantId:"deliverya"},staff={email:"deliverystaff@example.invalid",tenantId:"deliveryb"},other={email:"deliveryother@example.invalid",tenantId:"deliveryc"};
let ref={tenantId:owner.tenantId,id:"deliveryfixture"};
const facts={id:ref.id,name:"Fictional Delivery Center",goal:2500000,prospects:[],gifts:[],constituents:[],info:{private:"PRIVATE48271",survey:{questions:[{id:"q1",text:"Can we help?",options:["Yes","No"],multi:false}],responses:[{private:"PRIVATE48271"}]}}};
const base={actor:owner,ref,issuedAt:clock-1000,expiresAt:clock+590000,websiteRelease:"a".repeat(40),backendRelease:"b".repeat(40),websiteOrigin:"https://website.example.vercel.app",backendOrigin:"https://backend.example.vercel.app"};
const webRuntime=()=>({environment:"preview",branch:"campaign-platform-slice",release:"a".repeat(40),origin:base.websiteOrigin});
let providerWires=0,mailWires=0,createWires=0,storageWires=0,unknown=false,live=false,wrongPrice=false,unpaid=false,delayCatalog=null;
const sessions=new Map();
function stripeSession(row,id,status="open"){
 return {id,livemode:false,mode:"payment",currency:"usd",amount_total:row.amountCents,amount_subtotal:row.amountCents,
  total_details:{amount_discount:0,amount_tax:0,amount_shipping:0},client_reference_id:row.key,metadata:{launchTestKey:row.key,launchTestId:row.id},
  status,payment_status:status==="complete"?"paid":"unpaid",url:"https://checkout.stripe.com/c/pay/"+id,subscription:null};
}
const json=(b,status=200)=>new Response(JSON.stringify(b),{status,headers:{"content-type":"application/json"}});
global.fetch=async(url,init={})=>{
 if(url===process.env.ENGAGE_CAMPAIGN_URL||url===base.backendOrigin+"/api/campaign-platform"){storageWires++;return post(new Request(url,init));}
 if(url==="https://api.resend.com/emails"){
  mailWires++;const b=JSON.parse(init.body);assert.deepEqual(b.to,["info@catapultfr.com"]);assert.equal(b.from,"Catapult Fundraising Website <website@catapultfr.com>");
  assert.equal(init.redirect,"error");assert.match(init.headers["Idempotency-Key"],/^launch-survey-[a-f0-9]{64}$/);assert.doesNotMatch(JSON.stringify(b),/PRIVATE48271/);
  if(unknown)throw Error("private-provider-content");return json({id:"fictionalMailReceipt"});
 }
 if(url.startsWith("https://api.stripe.com/v1/")){
  providerWires++;assert.equal(init.redirect,"error");assert.equal(init.headers.Authorization,"Bearer sk_test_fictional");
  const p=url.split("/v1/")[1];
  if(p==="account")return json({id:"acct_fictional"});
  if(p==="balance")return json({livemode:live});
  if(p.startsWith("prices/")){if(delayCatalog)await delayCatalog();return json({id:p.slice(7),livemode:false,active:true,type:"one_time",recurring:null,currency:"usd",unit_amount:wrongPrice?1:p.endsWith("setup")?499900:129900,billing_scheme:"per_unit"});}
  if(p==="checkout/sessions"){
   createWires++;const b=new URLSearchParams(init.body);assert.equal(b.get("mode"),"payment");assert.equal(b.get("allow_promotion_codes"),"false");assert.equal(b.has("subscription_data"),false);
   assert.equal(b.get("payment_method_types[0]"),"card");assert.equal(b.get("line_items[0][price]"),"price_setup");assert.equal(b.get("line_items[0][quantity]"),"1");
   assert.match(init.headers["Idempotency-Key"],/^launch-test-[a-f0-9]{64}$/);assert.equal(b.has("customer_email"),false);
   const row={id:b.get("metadata[launchTestId]"),key:b.get("metadata[launchTestKey]"),amountCents:499900+(b.has("line_items[1][price]")?129900:0)};
   const s=stripeSession(row,"cs_test_fictional"+createWires);sessions.set(s.id,{s,training:b.has("line_items[1][price]")});
   if(unknown)throw Error("private-provider-content");return json(s);
  }
  const m=p.match(/^checkout\/sessions\/(cs_test_[A-Za-z0-9]+)(\/line_items\?limit=3)?$/);
  if(m){const data=sessions.get(m[1]);assert.ok(data);if(m[2])return json({has_more:false,data:[{quantity:1,price:{id:"price_setup",livemode:false},currency:"usd"},...(data.training?[{quantity:1,price:{id:"price_training",livemode:false},currency:"usd"}]:[])]});
   return json({...data.s,status:unpaid?"open":"complete",payment_status:unpaid?"unpaid":"paid"});}
 }
 throw Error("Forbidden external wire: "+String(url).split("?")[0]);
};
let checks=0;const pass=s=>console.log(`PASS ${++checks}: ${s}`);
async function backendCommand(action,actor,command,status=200){
 const r=await post(new Request(base.backendOrigin+"/api/campaign-platform",{method:"POST",headers:{authorization:"Bearer "+process.env.PORTAL_WRITE_SECRET,"content-type":"application/json"},body:JSON.stringify({action,actor,command})}));
 const b=await r.json();assert.equal(r.status,status,JSON.stringify(b));assert.equal(r.headers.get("cache-control"),"no-store");return b;
}
const check=(c,status=200,actor=owner)=>backendCommand("campaignTestCheckout",actor,c,status);
const command=(id="1".repeat(64),remoteTraining=false)=>({op:"create",ref,id,remoteTraining,confirmed:true});
const status=id=>({op:"status",ref,id}),confirm=id=>({op:"confirm",ref,id});
async function prepareMail(note){
 const q=await store.services(owner,{op:"prepareSurvey",ref,details:{purpose:"Fictional planning",audience:"Fictional supporters",targetResponses:5,contactName:"Fictional Contact",contactEmail:"contact@example.invalid",notes:note}});
 const row=(await store.services(owner,{op:"list",ref})).requests.find(r=>r.id===q.id);
 await store.services(owner,{op:"prepareSurveyEmail",ref,id:q.id,scopeDigest:row.scopeDigest,confirmed:true});
 const registry=parseServiceRegistry(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),ref);
 const mail=registry.requests.find(r=>r.id===q.id).surveyEmail;
 surveyApproval={...base,purpose:"survey-test-send",requestId:q.id,mailKey:mail.key};return q.id;
}
const send=id=>dispatchReviewedSurvey(owner,ref,id,{approval:()=>surveyApproval,runtime:webRuntime,now:()=>clock,currentSession:async()=>session,key:()=>"fictional-resend-key",wire:global.fetch,storeSecret:()=>process.env.PORTAL_WRITE_SECRET});
(async()=>{
 store=new EngageStore();for(const a of [owner,staff,other])await store.createAccount(a.email,"fictional-password-only",a.tenantId);
 await store.saveCampaign(owner,facts);session=owner;
 const before=await cp.accessPort.read(ref);
 const offMail=require(path.join(web,"app/api/campaign-platform/survey-delivery/route.ts"));
 const offPay=require(path.join(web,"app/api/campaign-platform/checkout/route.ts"));
 const offHook=require(path.join(backend,"app/api/campaign-platform/checkout-webhook/route.ts"));
 let n=storageWires;
 for(const route of [offMail,offPay,offHook])assert.equal((await route.POST(new Request("https://website.example.vercel.app/api/unused",{method:"POST",body:"not JSON"}))).status,503);
 assert.equal(storageWires,n);assert.equal(mailWires+providerWires,0);
 const {boundedBody}=require(path.join(web,"lib/campaign-platform/bounded-body.ts"));
 assert.equal((await boundedBody(new Request("https://fictional.invalid",{method:"POST",body:Buffer.from([239,187,191,123,125])}),20)).charCodeAt(0),65279,"raw signed bytes retain BOM");
 await assert.rejects(boundedBody(new Request("https://fictional.invalid",{method:"POST",body:"x".repeat(2049)}),2048));
 await assert.rejects(boundedBody(new Request("https://fictional.invalid",{method:"POST",body:Buffer.from([255])}),2048));
 await check(command(),503);await backendCommand("campaignSurveyDelivery",owner,{op:"claim",ref,id:"0".repeat(20)},503);
 await assert.rejects(new TestCheckoutRuntime(cp.accessPort,{key:()=>{throw Error("forbidden-key-supplier")}}).run(owner,command()),e=>e.code==="unavailable");
 await assert.rejects(dispatchReviewedSurvey(owner,ref,"0".repeat(20),{key:()=>{throw Error("forbidden-key-supplier")}}),e=>e.code==="unavailable");
 assert.equal(mailWires+providerWires,0);pass("actual default-off facade/backend/webhook refuses before storage/provider/config");
 const mail=await prepareMail("One exact fictional inquiry");
 await send(mail);assert.equal(mailWires,1);
 assert.equal((await store.services(owner,{op:"list",ref})).requests.find(q=>q.id===mail).surveyEmail.status,"accepted");
 await assert.rejects(send(mail));assert.equal(mailWires,1);
 pass("actual website session coordinator -> Engage JSON -> backend durable claim -> provider acceptance/receipt, no replay");
 const uncertain=await prepareMail("Uncertain fictional delivery");unknown=true;
 await assert.rejects(send(uncertain),e=>!e.message.includes("private-provider"));unknown=false;
 assert.equal((await store.services(owner,{op:"list",ref})).requests.find(q=>q.id===uncertain).surveyEmail.status,"unconfirmed");
 await assert.rejects(send(uncertain));assert.equal(mailWires,2);
 pass("ambiguous mail retains durable no-retry claim, no raw error or service-delivery claim");
 const expiring=await prepareMail("Expired delayed validation");const savedClock=clock;
 let contextReads=0;
 const delayedWire=async(url,init)=>{const r=await global.fetch(url,init);if(url.includes("/api/campaign-platform")&&JSON.parse(init.body).command.op==="context"&&++contextReads===2)clock=surveyApproval.expiresAt;return r;};
 await assert.rejects(dispatchReviewedSurvey(owner,ref,expiring,{approval:()=>surveyApproval,runtime:webRuntime,now:()=>clock,currentSession:async()=>owner,key:()=>"fictional",wire:delayedWire,storeSecret:()=>process.env.PORTAL_WRITE_SECRET}));
 clock=savedClock;assert.equal(mailWires,2);assert.equal((await store.services(owner,{op:"list",ref})).requests.find(q=>q.id===expiring).surveyEmail.status,"sending");
 pass("delayed post-claim backend validation past absolute window blocks provider, claim retained");
 const acceptedThenExpired=await prepareMail("Provider accepted before fictional receipt expiry");
 const acceptedWire=async(url,init)=>{const r=await global.fetch(url,init);if(url==="https://api.resend.com/emails")clock=surveyApproval.expiresAt;return r;};
 await assert.rejects(dispatchReviewedSurvey(owner,ref,acceptedThenExpired,{approval:()=>surveyApproval,runtime:webRuntime,now:()=>clock,currentSession:async()=>owner,key:()=>"fictional",wire:acceptedWire,storeSecret:()=>process.env.PORTAL_WRITE_SECRET}),
  e=>e.code==="unavailable"&&/provider returned acceptance/.test(e.message)&&/receipt could not be confirmed/.test(e.message)&&/do not resend/.test(e.message)&&!/Nothing new was dispatched|NOT SENT/.test(e.message));
 clock=savedClock;assert.equal(mailWires,3);
 const acceptedClaim=(await store.services(owner,{op:"list",ref})).requests.find(q=>q.id===acceptedThenExpired).surveyEmail;
 assert.equal(acceptedClaim.status,"sending");
 const retainedRaw=await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)});
 await assert.rejects(send(acceptedThenExpired));assert.equal(mailWires,3);
 assert.equal(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),retainedRaw,"post-acceptance expiry/replay must not reset any claim or prior history bytes");
 assert.deepEqual((await store.services(owner,{op:"list",ref})).requests.find(q=>q.id===acceptedThenExpired).surveyEmail,acceptedClaim);
 pass("actual provider acceptance then expiry truthfully reports unconfirmed receipt/do-not-resend, retains exact claim and prevents another wire");
 checkoutApproval={...base,purpose:"checkout-test",account:"acct_fictional",setupPrice:"price_setup",remoteTrainingPrice:"price_training",requestId:"1".repeat(64),commands:["history","create","status","confirm"],remoteTraining:false};
 await check({...command(),amountCents:1},400);await check({...command(),remoteTraining:"yes"},403);
 await check(command(),503,other);
 const i=await store.access(owner,{op:"invite",ref,email:staff.email,role:"staff"});await store.access(staff,{op:"redeem",token:i.token});
 await check(command(),503,staff); // pinned approval denies before role/store, not an account-wide grant.
 checkoutApproval={...checkoutApproval,actor:staff};await check(command(),403,staff);
 checkoutApproval={...checkoutApproval,actor:owner};
 assert.equal(createWires,0);pass("strict server-owned amount/catalog/scope; unrelated account and staff cannot create");
 const race=()=>post(new Request(base.backendOrigin+"/api/campaign-platform",{method:"POST",headers:{authorization:"Bearer "+process.env.PORTAL_WRITE_SECRET,"content-type":"application/json"},
  body:JSON.stringify({action:"campaignTestCheckout",actor:owner,command:command("1".repeat(64),false)})}));
 const results=await Promise.all([race(),race()]);
 assert.ok(results.some(r=>r.status===200));assert.ok(results.every(r=>[200,409].includes(r.status)));
 assert.equal(createWires,1);const open=await check(status("1".repeat(64)));assert.equal(open.state,"open");
 await check(command("1".repeat(64),true),403);assert.equal(createWires,1);
 assert.doesNotMatch(JSON.stringify(open),/sk_test|providerId|price_setup|"key"|acct_fictional/);
 pass("actual receiver + ACL/body/services CAS serializes setup-only test creation, changed training selection denied, hosted-card only");
 unpaid=true;await check(confirm(open.id),503);unpaid=false;
 const paid=await check(confirm(open.id));assert.equal(paid.state,"confirmed");assert.deepEqual(paid.entitlement,{mode:"test",guidedSetup:true,remoteTraining:false});
 await check(confirm(open.id));assert.equal(createWires,1);
 const beforeRegistry=parseServiceRegistry(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),ref);
 const row=beforeRegistry.testCheckouts[0];
 const event={id:"evt_fictional",livemode:false,type:"checkout.session.completed",data:{object:sessions.get(row.sessionId).s}};
 const raw=JSON.stringify(event),sig="t="+Math.floor(clock/1000)+",v1="+crypto.createHmac("sha256","whsec_fictional").update(Math.floor(clock/1000)+"."+raw).digest("hex");
 const runtime=new TestCheckoutRuntime(cp.accessPort,{approval:()=>checkoutApproval,now:()=>clock});
 await runtime.webhook(raw,sig);await runtime.webhook(raw,sig);
 const reloaded=await check(status(row.id));assert.deepEqual(reloaded.entitlement,paid.entitlement);
 const history=await check({op:"history",ref});assert.equal(history.checkouts[0].id,row.id);assert.equal(history.checkouts[0].state,"confirmed");
 let registry=parseServiceRegistry(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),ref);
 assert.deepEqual(registry.testCheckouts[0].eventIds,["evt_fictional"]);
 assert.equal(registry.requests.length,beforeRegistry.requests.length);assert.deepEqual(registry.requests,beforeRegistry.requests);
 pass("provider-paid retrieval+line items, signed webhook/replay, durable TEST-only entitlement; service/mail history unchanged");
 await assert.rejects(runtime.webhook(raw+" ",sig),e=>e.code==="invalid");
 assert.throws(()=>verifyTestCheckoutEvent(raw,sig,"whsec_fictional",clock+301000));
 const liveRaw=JSON.stringify({...event,livemode:true}),liveSig="t="+Math.floor(clock/1000)+",v1="+crypto.createHmac("sha256","whsec_fictional").update(Math.floor(clock/1000)+"."+liveRaw).digest("hex");
 await assert.rejects(runtime.webhook(liveRaw,liveSig),e=>e.code==="invalid");
 pass("tampered/expired/live webhook denied before entitlement mutation");
 // Independent negative cases need separate fictional campaigns: setup is one claim per campaign.
 const originalCheckoutRef=ref,independentCases=[];
 async function freshCheckoutCase(id){
  ref={tenantId:owner.tenantId,id:"checkoutcase"+id};
  await store.saveCampaign(owner,{...facts,id:ref.id});
  independentCases.push({ref,body:await cp.accessPort.read(ref)});
  const invite=await store.access(owner,{op:"invite",ref,email:staff.email,role:"staff"});
  await store.access(staff,{op:"redeem",token:invite.token});
  checkoutApproval={...checkoutApproval,actor:owner,ref,requestId:id.repeat(64)};
 }
 await freshCheckoutCase("2");
 live=true;await check(command("2".repeat(64)),503);live=false;
 assert.equal(createWires,1);await check(command("2".repeat(64)));assert.equal(createWires,1);
 await freshCheckoutCase("3");
 wrongPrice=true;await check(command("3".repeat(64)),503);wrongPrice=false;assert.equal(createWires,1);
 pass("live operator or wrong test price blocked before checkout POST; uncertain attempts never redispatched");
 await freshCheckoutCase("4");
 unknown=true;await check(command("4".repeat(64)),503);unknown=false;assert.equal(createWires,2);
 await check(command("4".repeat(64)));assert.equal(createWires,2);
 assert.equal((await check(status("4".repeat(64)))).state,"unconfirmed");
 pass("lost create response retains original test idempotency claim, no blind new session");
 await freshCheckoutCase("5");
 delayCatalog=async()=>{clock=checkoutApproval.expiresAt;};
 await check(command("5".repeat(64)),503);clock=savedClock;delayCatalog=null;assert.equal(createWires,2);
 pass("catalog response after deadline cannot dispatch a test session");
 await freshCheckoutCase("6");
 // A pinned invited administrator downgraded during catalog validation.
 await store.access(owner,{op:"member",ref,email:staff.email,role:"administrator"});
 checkoutApproval={...checkoutApproval,actor:staff,requestId:"6".repeat(64)};let downgraded=false;
 delayCatalog=async()=>{if(!downgraded){downgraded=true;await store.access(owner,{op:"member",ref,email:staff.email,role:"viewer"});}};
 await check(command("6".repeat(64)),503,staff);delayCatalog=null;assert.equal(createWires,2);
 pass("post-await actual admin role downgrade blocks provider create");
 await freshCheckoutCase("7");
 delayCatalog=async()=>{checkoutApproval.expiresAt+=1;};
 await check(command("7".repeat(64)),503);delayCatalog=null;assert.equal(createWires,2);
 checkoutApproval={...checkoutApproval,expiresAt:base.expiresAt};
 pass("in-place approval/release mutation during awaited catalog validation cannot widen captured authority");
 ref=originalCheckoutRef;checkoutApproval={...checkoutApproval,actor:owner,ref};
 for(const fixture of independentCases)assert.equal(await cp.accessPort.read(fixture.ref),fixture.body,"independent negative case preserves its complete original campaign body");
 registry=parseServiceRegistry(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),ref);
 const corrupt=structuredClone(registry);corrupt.testCheckouts[0].entitlement.mode="live";assert.throws(()=>parseServiceRegistry(JSON.stringify(corrupt),ref));
 const badUrl=structuredClone(registry);badUrl.testCheckouts[0].url=["https://checkout.stripe.com/c/pay/fictional"];assert.throws(()=>parseServiceRegistry(JSON.stringify(badUrl),ref));
 for(const key of ["id","key","account","setupPrice","trainingPrice"]){
  const bad=structuredClone(registry);bad.testCheckouts[0][key]=[bad.testCheckouts[0][key]];
  assert.throws(()=>parseServiceRegistry(JSON.stringify(bad),ref),undefined,`array corruption: ${key}`);
 }
 const duplicate=structuredClone(registry),copy=structuredClone(duplicate.testCheckouts[0]);
 copy.id=[copy.id];copy.key=[copy.key];copy.state="creating";copy.sessionId=null;copy.url=null;copy.confirmedAt=null;copy.eventIds=[];copy.entitlement=null;
 duplicate.testCheckouts.push(copy);assert.throws(()=>parseServiceRegistry(JSON.stringify(duplicate),ref));
 assert.throws(()=>parseServiceRegistry(JSON.stringify({...registry,testCheckouts:[...registry.testCheckouts,registry.testCheckouts[0]]}),ref));
 const legacy={...registry};delete legacy.testCheckouts;assert.doesNotThrow(()=>parseServiceRegistry(JSON.stringify(legacy),ref));
 assert.equal(await cp.accessPort.read(ref),before);
 const campaigns=await store.listCampaigns(owner);assert.equal(campaigns.length,1+independentCases.length);assert.deepEqual(campaigns.map(c=>c.id).sort(),[ref.id,...independentCases.map(c=>c.ref.id)].sort());assert.doesNotMatch(JSON.stringify(campaigns),/evt_fictional|cs_test|testCheckouts/);
 pass("legacy compatibility, corrupted TEST entitlement fails closed, source bytes unchanged, sidecar excluded from campaigns/AI");

 // Real policy readers now execute against only fictional, process-local settings.
 const pkg=require(path.join(web,"lib/campaign-platform/operation-approval-package.server.ts"));
 const backendPkg=require(path.join(backend,"lib/campaign-platform/operation-approval-package.server.ts"));
 const pinned={...base,websiteOrigin:pkg.WEBSITE_OPERATION_ORIGIN,backendOrigin:pkg.BACKEND_OPERATION_ORIGIN};
 const rt=side=>({environment:"preview",branch:side==="website"?"campaign-platform-slice":"feat/campaign-platform-store",
  release:side==="website"?pinned.websiteRelease:pinned.backendRelease,origin:side==="website"?pinned.websiteOrigin:pinned.backendOrigin});
 const sample={...pinned,purpose:"survey-test-send",requestId:"a".repeat(20),mailKey:"d".repeat(64)};
 const sealed=pkg.sealOperationApproval(sample);
 assert.equal(backendPkg.sealOperationApproval(sample),sealed);
 for(const side of ["website","backend"]){
  assert.deepEqual(pkg.readOperationApproval(sealed,"survey-test-send",side,rt(side),clock),sample);
  for(const raw of [null,undefined,[],[sealed],"",sealed+" ",sealed.replace('"kind":','"kind":"duplicate","kind":'),"\ufeff"+sealed,"x".repeat(4097)]){
   assert.equal(pkg.readOperationApproval(raw,"survey-test-send",side,rt(side),clock),null);
  }
  const wrongDigest=JSON.parse(sealed);wrongDigest.digest="0".repeat(64);
  assert.equal(pkg.readOperationApproval(JSON.stringify(wrongDigest),"survey-test-send",side,rt(side),clock),null);
  assert.equal(pkg.readOperationApproval(sealed,"checkout-test",side,rt(side),clock),null);
  for(const patch of [{environment:"production"},{branch:"main"},{release:"c".repeat(40)},{origin:"https://foreign.vercel.app"}]){
   assert.equal(pkg.readOperationApproval(sealed,"survey-test-send",side,{...rt(side),...patch},clock),null);
  }
  for(const t of [sample.issuedAt-1,sample.expiresAt,sample.expiresAt+1,NaN,Infinity,"1900000000000"]){
   assert.equal(pkg.readOperationApproval(sealed,"survey-test-send",side,rt(side),t),null);
  }
 }
 for(const field of ["purpose","requestId","mailKey","websiteRelease","backendRelease","websiteOrigin","backendOrigin"]){
  const bad=structuredClone(sample);bad[field]=[bad[field]];assert.throws(()=>pkg.sealOperationApproval(bad));
 }
 for(const field of ["email","tenantId"]){const bad=structuredClone(sample);bad.actor[field]=[bad.actor[field]];assert.throws(()=>pkg.sealOperationApproval(bad));}
 for(const field of ["id","tenantId"]){const bad=structuredClone(sample);bad.ref[field]=[bad.ref[field]];assert.throws(()=>pkg.sealOperationApproval(bad));}
 for(const patch of [{extra:true},{issuedAt:String(clock)},{expiresAt:sample.issuedAt+600001},{issuedAt:-1},{websiteOrigin:"https://foreign.vercel.app"},
  {actor:{...owner,email:owner.email.toUpperCase()}},{actor:{...owner,extra:true}},{ref:{...ref,extra:true}}]){
  assert.throws(()=>pkg.sealOperationApproval({...sample,...patch}));
 }
 const checkoutPackage={...pinned,purpose:"checkout-test",requestId:"e".repeat(64),account:"acct_fictional",setupPrice:"price_setup",remoteTrainingPrice:"price_training",commands:["history","create","status","confirm"],remoteTraining:false};
 assert.ok(pkg.readOperationApproval(pkg.sealOperationApproval(checkoutPackage),"checkout-test","backend",rt("backend"),clock));
 for(const field of ["account","setupPrice","remoteTrainingPrice"]){const bad={...checkoutPackage,[field]:[checkoutPackage[field]]};assert.throws(()=>pkg.sealOperationApproval(bad));}
 assert.throws(()=>pkg.sealOperationApproval({...checkoutPackage,remoteTrainingPrice:checkoutPackage.setupPrice}));
 for(const code of [0,1,8,11,31,127]){
  assert.throws(()=>pkg.sealOperationApproval({...sample,actor:{...owner,email:"name"+String.fromCharCode(code)+"@example.invalid"}}));
 }
 pass("actual shared sealed-package readers reject malformed/corrupt/coerced/duplicate/foreign-runtime/wrong-purpose/expired authority");
 const runtimeKeys=["VERCEL_ENV","VERCEL_GIT_COMMIT_REF","VERCEL_GIT_COMMIT_SHA","VERCEL_BRANCH_URL"];
 async function sideRun(side,fn){
  const saved=runtimeKeys.map(k=>process.env[k]),r=rt(side);
  Object.assign(process.env,{VERCEL_ENV:r.environment,VERCEL_GIT_COMMIT_REF:r.branch,VERCEL_GIT_COMMIT_SHA:r.release,VERCEL_BRANCH_URL:new URL(r.origin).host});
  try{return await fn();}finally{runtimeKeys.forEach((k,i)=>saved[i]===undefined?delete process.env[k]:process.env[k]=saved[i]);}
 }
 const existingWire=global.fetch;let expireAfterAcceptance=false;
 global.fetch=async(url,init)=>{
  if(url===pinned.backendOrigin+"/api/campaign-platform"){
   storageWires++;return sideRun("backend",()=>post(new Request(url,init)));
  }
  const result=await existingWire(url,init);
  if(url==="https://api.resend.com/emails"&&expireAfterAcceptance)clock=sample.expiresAt;
  return result;
 };
 // Relative session import is also replaced by the same fictional session seam.
 packagePolicies=true;
 process.env.RESEND_API_KEY="fictional-approved-resend-only";
 delete process.env.LAUNCH_PREVIEW_OPERATION_PACKAGE;
 const noAuthorityBefore=storageWires,wireBefore=mailWires+providerWires;
 await sideRun("website",async()=>{
  assert.equal((await offMail.POST(new Request(pinned.websiteOrigin+"/api/campaign-platform/survey-delivery",{method:"POST",body:"bad"}))).status,503);
  assert.equal((await offPay.POST(new Request(pinned.websiteOrigin+"/api/campaign-platform/checkout",{method:"POST",body:"bad"}))).status,503);
 });
 assert.equal(storageWires,noAuthorityBefore);assert.equal(mailWires+providerWires,wireBefore);
 pass("real installed getters absent-package route denial before session/store/provider, no null-to-active fallback");
 const actualRouteRequest=()=>new Request(pinned.websiteOrigin+"/api/campaign-platform/survey-delivery",{method:"POST",
  headers:{"content-type":"application/json",origin:pinned.websiteOrigin},
  body:JSON.stringify({id:sample.requestId,ref,confirmed:true})});
 packagePolicies=false;
 const actualMail=await prepareMail("Actual policy package fictional route receipt");
 sample.requestId=actualMail;sample.mailKey=surveyApproval.mailKey;
 process.env.LAUNCH_PREVIEW_OPERATION_PACKAGE=pkg.sealOperationApproval(sample);packagePolicies=true;
 let response=await sideRun("website",()=>offMail.POST(actualRouteRequest()));
 assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
 assert.equal((await response.json()).status,"accepted");
 packagePolicies=false;
 assert.equal((await store.services(owner,{op:"list",ref})).requests.find(q=>q.id===actualMail).surveyEmail.status,"accepted");
 const acceptedRaw=await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),acceptedWires=mailWires,acceptedStorage=storageWires;
 packagePolicies=true;clock=sample.expiresAt;
 response=await sideRun("website",()=>offMail.POST(actualRouteRequest()));
 assert.equal(response.status,503);const expiredMessage=JSON.stringify(await response.json());
 assert.match(expiredMessage,/earlier dispatch may be unconfirmed/);assert.match(expiredMessage,/Do not resend/);
 assert.doesNotMatch(expiredMessage,/NOT SENT|Nothing new was dispatched/);
 assert.equal(mailWires,acceptedWires);assert.equal(storageWires,acceptedStorage);
 assert.equal(await cp.accessPort.read({tenantId:ref.tenantId,id:servicesId(ref.id)}),acceptedRaw);
 clock=savedClock;delete process.env.LAUNCH_PREVIEW_OPERATION_PACKAGE;
 response=await sideRun("website",()=>offMail.POST(actualRouteRequest()));
 assert.equal(response.status,503);assert.doesNotMatch(JSON.stringify(await response.json()),/NOT SENT|Nothing new was dispatched/);
 assert.equal(mailWires,acceptedWires);assert.equal(storageWires,acceptedStorage);
 pass("actual route + real getter sends once fictionally, expiry/removal retry truthfully reconciles prior acceptance with no store read/reset/resend");
 packagePolicies=false;
 const postWireId=await prepareMail("Real package post-wire expiry");
 sample.requestId=postWireId;sample.mailKey=surveyApproval.mailKey;
 process.env.LAUNCH_PREVIEW_OPERATION_PACKAGE=pkg.sealOperationApproval(sample);packagePolicies=true;expireAfterAcceptance=true;
 response=await sideRun("website",()=>offMail.POST(actualRouteRequest()));
 assert.equal(response.status,503);const postWireMessage=JSON.stringify(await response.json());
 assert.match(postWireMessage,/provider returned acceptance/);assert.match(postWireMessage,/do not resend/);
 assert.doesNotMatch(postWireMessage,/NOT SENT|Nothing new was dispatched/);
 assert.equal(mailWires,acceptedWires+1);clock=savedClock;expireAfterAcceptance=false;packagePolicies=false;
 assert.equal((await store.services(owner,{op:"list",ref})).requests.find(q=>q.id===postWireId).surveyEmail.status,"sending");
 pass("real package reader expiry after fictional provider acceptance retains original sending claim and truthful receipt-unknown route response");
 global.fetch=existingWire;delete process.env.LAUNCH_PREVIEW_OPERATION_PACKAGE;delete process.env.RESEND_API_KEY;

 console.log(JSON.stringify({checks,mailWires,providerWires,createWires,storageWires,actualExternalCalls:0,sqlCalls:0,mode:"fictional composed source proof"}));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>Date.now=realNow);
