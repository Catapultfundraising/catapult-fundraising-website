// Real built local HTTPS controls, fictional signup + CSV/person + saved service intake.
// No deployed account, PI/payment/email/provider call. Not evidence of service activation.
const {chromium}=require("/workspace/qa/node_modules/playwright");
const {spawn}=require("node:child_process"),fs=require("node:fs"),https=require("node:https"),http=require("node:http"),assert=require("node:assert/strict");
const dir="/workspace/phase-3-services-ui-evidence";fs.mkdirSync(dir,{recursive:true});
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3200"],{env:{...process.env,CP_STORE:"memory",PORTAL_WRITE_SECRET:"fictional-local-services-secret-only"},stdio:["ignore","pipe","pipe"]});
let browser,proxy,page;
(async()=>{
 await new Promise((resolve,reject)=>{app.stdout.on("data",d=>{if(String(d).includes("Ready"))resolve()});app.stderr.on("data",d=>fs.appendFileSync(dir+"/server.log",d));app.on("exit",c=>reject(Error("server exit "+c)))});
 proxy=https.createServer({key:fs.readFileSync("/workspace/access-tls/key.pem"),cert:fs.readFileSync("/workspace/access-tls/cert.pem")},(req,res)=>{
  const up=http.request({hostname:"127.0.0.1",port:3200,path:req.url,method:req.method,headers:{...req.headers,"x-forwarded-proto":"https"}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});up.on("error",()=>{res.writeHead(502);res.end()});req.pipe(up);
 });
 await new Promise(r=>proxy.listen(3443,r));browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000}});page=await context.newPage();page.setDefaultTimeout(30000);
 const errors=[],requests=[];page.on("pageerror",e=>errors.push(e.message));
 page.on("request",r=>{if(r.url().includes("/api/campaign-platform/services"))requests.push(JSON.parse(r.postData()||"{}"));});
 await page.goto("https://localhost:3443/campaign-platform-preview");
 await page.getByLabel("Account email").fill("services-review@example.invalid");await page.getByPlaceholder("Password",{exact:true}).fill("fictional-review-password");
 await page.getByRole("button",{name:"Create account",exact:true}).click();await page.getByText("Signed in as",{exact:false}).waitFor();
 await page.getByLabel("Organization",{exact:true}).fill("Fictional Services Learning Center");
 await page.locator('input[type="file"]').first().setInputFiles({name:"fictional-service-person.csv",mimeType:"text/csv",
  buffer:Buffer.from("Prospect ID,Addressee / full name,Primary first name,Primary last name,Home city,Home state,Campaign gift or pledge amount,Gift or pledge\nF001,Fictional Anne Example,Fictional Anne,Example,Fictional City,NV,1200,Gift\n")});
 await page.getByText("1 rows found.",{exact:false}).waitFor();
 await page.getByRole("button",{name:"Create campaign with this donor file",exact:true}).click();
 await page.getByRole("button",{name:"Hide setup",exact:true}).click();await page.getByText("Saved to your account",{exact:true}).first().waitFor();
 const panel=page.locator("details").filter({has:page.locator("summary").filter({hasText:"PIR & survey services · saved intake"})});
 await panel.locator("summary").first().click();assert.equal(requests.length,0,"no mount/open service call");
 await panel.getByRole("button",{name:"Load / reload saved service history",exact:true}).click();await panel.getByText("No saved PIR or survey service intake for this campaign.",{exact:true}).waitFor();
 const forms=panel.locator("form"),pir=forms.nth(0),survey=forms.nth(1);
 const options=await pir.locator("select option").allTextContents();assert.ok(options.includes("Fictional Anne Example"));
 await pir.locator("select").selectOption({label:"Fictional Anne Example"});
 assert.equal(await pir.getByLabel("City",{exact:true}).inputValue(),"Fictional City");assert.equal(await pir.getByLabel("State (two letters)",{exact:true}).inputValue(),"NV");
 await pir.getByLabel("Relationship to your organization",{exact:true}).fill("Fictional longtime volunteer and annual supporter.");
 await pir.getByLabel("Identity / research notes (optional)",{exact:true}).fill("Fictional request only. Do not send or charge.");
 await pir.getByRole("button",{name:"Save PIR intake · not an order",exact:true}).click();await panel.getByRole("heading",{name:"PIR: Fictional Anne Example · Saved intake · NOT SENT",exact:true}).waitFor();
 await survey.getByLabel("Purpose / decisions to inform",{exact:true}).fill("Understand the fictional supporters' views before planning.");
 await survey.getByLabel("Audience and selection criteria",{exact:true}).fill("Fictional board and selected supporters; sample not yet supplied.");
 await survey.getByLabel("Requested completed responses",{exact:true}).fill("25");
 await survey.getByLabel("Scope contact",{exact:true}).fill("Fictional Study Contact");await survey.getByLabel("Scope contact email",{exact:true}).fill("study@example.invalid");
 await survey.getByLabel("Timing / constraints / requested deliverables",{exact:true}).fill("Quote only; no calling, notification or dispatch authorized.");
 await survey.getByRole("button",{name:"Save survey scope · not dispatched",exact:true}).click();
 await panel.getByRole("heading",{name:"Survey / calling scope · Saved intake · NOT SENT",exact:true}).waitFor();
 await page.screenshot({path:dir+"/services-saved-desktop.png",fullPage:true});
 const original=await page.evaluate(async()=> (await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns[0]);
 assert.equal(original.gifts[0].amount,1200);assert.equal(original.constituents[0].name,"Fictional Anne Example");
 await page.reload();const hide=page.getByRole("button",{name:"Hide setup",exact:true});await hide.waitFor();await hide.click();
 await panel.locator("summary").first().click();await panel.getByRole("button",{name:"Load / reload saved service history",exact:true}).click();
 await panel.getByRole("heading",{name:"PIR: Fictional Anne Example · Saved intake · NOT SENT",exact:true}).waitFor();
 await panel.getByRole("heading",{name:"Survey / calling scope · Saved intake · NOT SENT",exact:true}).waitFor();
 const snapshots=panel.getByText("Review saved identity / scope snapshot",{exact:true});await snapshots.nth(0).click();await snapshots.nth(1).click();
 await panel.getByText("Relationship: Fictional longtime volunteer and annual supporter.",{exact:true}).waitFor();
 await panel.getByText("Requested completions: 25.",{exact:false}).waitFor();
 await page.screenshot({path:dir+"/services-reopened-snapshots.png",fullPage:true});
 const beforeCancel=await page.evaluate(async()=>await(await fetch("/api/campaign-platform/services",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({op:"list",ref:{tenantId:document.querySelector('select[aria-label=\"Active campaign\"]')?JSON.parse(document.querySelector('select[aria-label=\"Active campaign\"]').value)[0]:"",id:JSON.parse(document.querySelector('select[aria-label=\"Active campaign\"]').value)[1]}})})).json());
 assert.equal(beforeCancel.requests.length,2);assert.equal(beforeCancel.requests[0].status,"prepared");assert.equal(beforeCancel.requests[1].intake.questions.length,10);
 const pirCard=panel.locator("article").filter({hasText:"PIR: Fictional Anne Example · Saved intake · NOT SENT"});
 await pirCard.getByRole("button",{name:"Cancel saved intake",exact:true}).click();await panel.getByRole("heading",{name:"PIR: Fictional Anne Example · cancelled",exact:true}).waitFor();
 await page.setViewportSize({width:390,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:dir+"/services-mobile-390.png",fullPage:true});
 assert.deepEqual(errors,[]);
 const allowed=new Set(["list","preparePir","prepareSurvey","cancel"]);assert.ok(requests.every(r=>allowed.has(r.op)),"no quote/payment/dispatch operation from actual path");
 fs.writeFileSync(dir+"/result.json",JSON.stringify({passed:true,mode:"actual built local HTTPS controls and real memory store; fictional account; NOT deployed PI/commerce acceptance",
  checks:["real signup/CSV/create","PIR selected stable saved prospect and supplied relationship","survey saved exact10question snapshot/contact/25requested completions","account reload retained both intakes","cancel unsent intake","no opening side effect","no paid/PI/dispatch action","1200money/person retained","390px no overflow"],serviceRequests:requests.map(r=>({op:r.op,ref:r.ref})),pageErrors:errors},null,2));
 console.log("PASS actual built local services signup/create/PIR/survey/save/reload/cancel/mobile; no real service, provider or commerce.");
})().catch(async e=>{console.error(e);if(page)await page.screenshot({path:dir+"/failure.png",fullPage:true}).catch(()=>{});process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(proxy)proxy.close();app.kill()});
