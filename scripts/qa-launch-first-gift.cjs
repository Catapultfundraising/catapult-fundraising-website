// Actual built local HTTPS controls, fictional account/data only. No provider.
const {chromium}=require("/workspace/qa/node_modules/playwright");
const {spawn}=require("node:child_process"),fs=require("node:fs"),https=require("node:https"),http=require("node:http"),assert=require("node:assert/strict");
const dir="/workspace/phase-1-first-gift-ui-evidence";fs.mkdirSync(dir,{recursive:true});
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3200"],{env:{...process.env,CP_STORE:"memory",PORTAL_WRITE_SECRET:"fictional-local-review-signing-secret-only"},stdio:["ignore","pipe","pipe"]});
let browser,proxy,page;
(async()=>{
 await new Promise((resolve,reject)=>{app.stdout.on("data",d=>{if(String(d).includes("Ready"))resolve()});app.stderr.on("data",d=>fs.appendFileSync(dir+"/server.log",d));app.on("exit",c=>reject(Error("server exit "+c)))});
 proxy=https.createServer({key:fs.readFileSync("/workspace/access-tls/key.pem"),cert:fs.readFileSync("/workspace/access-tls/cert.pem")},(req,res)=>{const up=http.request({hostname:"127.0.0.1",port:3200,path:req.url,method:req.method,headers:{...req.headers,"x-forwarded-proto":"https"}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});up.on("error",()=>{res.writeHead(502);res.end()});req.pipe(up)});
 await new Promise(r=>proxy.listen(3443,r));
 browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000}});page=await context.newPage();page.setDefaultTimeout(20000);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("https://localhost:3443/campaign-platform-preview");
 await page.getByLabel("Account email").fill("first-gift-review@example.invalid");await page.getByPlaceholder("Password",{exact:true}).fill("fictional-review-password");await page.getByRole("button",{name:"Create account",exact:true}).click();await page.getByText("Signed in as",{exact:false}).waitFor();
 await page.getByLabel("Organization",{exact:true}).fill("Fictional First Gift Fund");await page.getByLabel("Campaign goal ($100,000 to $500,000,000)",{exact:true}).fill("2500000");await page.getByRole("button",{name:"Create campaign & start setup (no donor file yet)",exact:true}).click();await page.getByRole("button",{name:"Hide setup",exact:true}).click();
 await page.getByText("Saved to your account",{exact:true}).first().waitFor();
 assert.equal(await page.evaluate(async()=>{
  const t=(await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns[0];
  t.constituents=[{cptid:100001,recordKey:"a",name:"Fictional First Prospect",state:"NV",given:0,
   profile:{id:"A",first:"Fictional",last:"Example",addr1:"123 Fictional-Only Way"},ds:{source:"donorsearch",confidence:"high",capacity:400000,rating:"B"}}];
  t.edits={a:{ask:100000,solicitor:"Fictional Staff"}};t.nextCptid=100002;
  return (await fetch("/api/campaign-platform/campaigns",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(t)})).status;
 }),200);
 async function openReview(){
  await page.getByText(/Gift opportunity review \(/).waitFor();
  const hide=page.getByRole("button",{name:"Hide setup",exact:true});if(await hide.isVisible())await hide.click();
  await page.getByText(/Gift opportunity review \(/).click();
 }
 await page.reload();await openReview();
 const form=page.locator("form").filter({has:page.getByRole("heading",{name:"Fictional First Prospect",exact:true})});
 await form.getByText("Legacy/unreviewed placement retained until this person's first staff review.",{exact:true}).waitFor();
 await page.screenshot({path:dir+"/first-gift-legacy.png",fullPage:true});
 async function decide(action,amount,reason="Fictional staff reviewed source horizon and campaign context."){
  await form.getByRole("combobox").selectOption(action);
  await form.locator('[name="amount"]').fill(String(amount));
  await form.locator('[name="reason"]').fill(reason);
  await form.getByRole("checkbox").check();await form.getByRole("button",{name:"Save opportunity decision"}).click();
  await form.getByText(new RegExp(`Reviewed: ${action}, ask`)).waitFor();
 }
 async function save(){
  await page.getByRole("button",{name:"Settings & account",exact:true}).click();await page.getByRole("button",{name:"Save campaign",exact:true}).click();
  await page.getByText("Saved to your account",{exact:true}).first().waitFor();await page.getByRole("button",{name:"Close settings",exact:true}).click();
 }
 await decide("accept",400000);await save();await page.reload();await openReview();
 await form.getByText(/Reviewed: accept, ask \$400,000/).waitFor();
 await page.getByRole("button",{name:"Gift Chart + GC2P",exact:true}).click();
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Excel",exact:true}).click();await(await download).saveAs(dir+"/first-gift-accepted.xlsx");
 await page.screenshot({path:dir+"/first-gift-accepted-chart.png",fullPage:true});
 await decide("change",250000);await decide("reject",0);await save();await page.reload();await openReview();
 await form.getByText(/Reviewed: reject, ask \$0/).waitFor();
 await decide("accept",400000);await save();
 assert.equal(await page.evaluate(async()=>{
  const t=(await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns[0];t.goal=3000000;
  return (await fetch("/api/campaign-platform/campaigns",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(t)})).status;
 }),200);
 await page.reload();await openReview();await form.getByText(/Evidence changed. Previous decision is inactive/).waitFor();
 await page.getByText("DonorSearch screening (not activated)",{exact:true}).click();
 const response=page.waitForResponse(r=>r.url().endsWith("/api/campaign-platform/screening"));
 await page.getByRole("button",{name:"Check screening status / reload history",exact:true}).click();assert.equal((await response).status(),503);
 await page.getByText("Screening is not activated. No provider request was sent.",{exact:true}).waitFor();
 assert.equal(await page.getByRole("button",{name:"Prepare selected identity (no provider call)"}).count(),0);
 await page.screenshot({path:dir+"/first-gift-paused-screening-off.png",fullPage:true});
 const saved=await page.evaluate(async()=> (await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns[0]);
 assert.equal(saved.edits.a.ask,100000);assert.deepEqual(saved.gifts,[]);assert.equal(saved.opportunities.a.action,"accept");
 await page.setViewportSize({width:390,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:dir+"/first-gift-mobile-390.png",fullPage:true});assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+"/result.json",JSON.stringify({passed:true,mode:"actual built local HTTPS + fictional account, synthetic saved evidence; NO provider/network screening",
  checks:["legacy first-gift retained","accept/change/reject actual controls","save/reload","actual numeric XLSX download","changed goal pauses reviewed placement","retained original manual ask/money","screening actual UI503, no hidden prepare controls","390 no overflow"],pageErrors:errors},null,2));
 console.log("PASS actual first-gift review controls/save/reload/download/paused evidence and default-off screening UI");
})().catch(async e=>{console.error(e);if(page)await page.screenshot({path:dir+"/failure.png",fullPage:true}).catch(()=>{});process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(proxy)proxy.close();app.kill()});
