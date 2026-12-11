// Actual built local HTTPS controls. Fictional stored-rating fixtures, never a vendor call.
const {chromium}=require("/workspace/qa/node_modules/playwright");
const {spawn}=require("node:child_process"),fs=require("node:fs"),https=require("node:https"),http=require("node:http"),assert=require("node:assert/strict");
const dir="/workspace/phase-1-review-ui-evidence";fs.mkdirSync(dir,{recursive:true});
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
 await page.getByLabel("Account email").fill("phase1-review@example.invalid");await page.getByPlaceholder("Password",{exact:true}).fill("fictional-review-password");await page.getByRole("button",{name:"Create account",exact:true}).click();await page.getByText("Signed in as",{exact:false}).waitFor();
 await page.getByLabel("Organization",{exact:true}).fill("Fictional Review Fund");await page.getByLabel("Campaign goal ($100,000 to $500,000,000)",{exact:true}).fill("2500000");await page.getByRole("button",{name:"Create campaign & start setup (no donor file yet)",exact:true}).click();await page.getByRole("button",{name:"Hide setup",exact:true}).click();
 await page.getByText("Saved to your account",{exact:true}).first().waitFor();
 // Seed only fictional evidence through the real authorized campaign transport.
 // This is not a test/claim of operational screening or returned identity matching.
 const seed=await page.evaluate(async()=>{
   const data=await(await fetch("/api/campaign-platform/campaigns")).json(),t=data.campaigns[0];
   t.constituents=[{cptid:100001,recordKey:"a",name:"Fictional Evidence Donor",state:"NV",given:153000,profile:{id:"A"},ds:{source:"donorsearch",confidence:"high",capacity:403000,rating:"B"}},
     {cptid:100002,recordKey:"b",name:"Fictional Sample Donor",state:"NV",given:1000,profile:{id:"B"},ds:{source:"sample",confidence:"high",capacity:1000000,rating:"A"}},
     {cptid:100003,recordKey:"c",name:"Fictional Declined Prospect",state:"NV",given:0,profile:{id:"C"}}];
   t.edits={c:{stage:"Declined",ask:75000}};t.nextCptid=100004;t.gifts=[
     {donor:"Fictional Evidence Donor",amount:100000,kind:"gift",date:null,origin:"import"},
     {donor:"Fictional Evidence Donor",amount:50000,kind:"pledge",date:null,origin:"import"},
     {donor:"Fictional Evidence Donor",amount:1000,kind:"gift",date:null,origin:"manual"},
     {donor:"Fictional Evidence Donor",amount:2000,kind:"pledge",date:null},
     {donor:"Fictional Sample Donor",amount:1000,kind:"gift",date:null,origin:"import"}];
   const r=await fetch("/api/campaign-platform/campaigns",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(t)});return r.status;
 });assert.equal(seed,200);
 await page.reload();await page.getByRole("button",{name:"Hide setup",exact:true}).click();
 await page.getByText(/Additional-gift opportunity review/).click();
 const form=page.locator("form").filter({has:page.getByRole("heading",{name:"Fictional Evidence Donor",exact:true})});
 await form.getByText("Awaiting staff review. Not seated.",{exact:true}).waitFor();
 assert.match(await page.locator("form").filter({has:page.getByRole("heading",{name:"Fictional Sample Donor",exact:true})}).innerText(),/Unassigned/);
 await page.screenshot({path:dir+"/review-before-accept.png",fullPage:true});
 await form.getByRole("checkbox").check();await form.getByRole("button",{name:"Save opportunity decision"}).click();
 await form.getByText(/Reviewed: accept/).waitFor();
 await page.getByRole("button",{name:"Gift Chart + GC2P",exact:true}).click();
 await page.getByRole("cell",{name:"$250,000",exact:true}).first().waitFor();
 await page.screenshot({path:dir+"/review-accepted-chart.png",fullPage:true});
 const dl=page.waitForEvent("download");await page.getByRole("button",{name:"Excel",exact:true}).click();await(await dl).saveAs(dir+"/accepted-additional-gift-chart.xlsx");
 async function save(){await page.getByRole("button",{name:"Settings & account",exact:true}).click();await page.getByRole("button",{name:"Save campaign",exact:true}).click();await page.getByText("Saved to your account",{exact:true}).first().waitFor();await page.getByRole("button",{name:"Close settings",exact:true}).click();}
 await save();await page.reload();await page.getByRole("button",{name:"Hide setup",exact:true}).click();await page.getByText(/Additional-gift opportunity review/).click();await page.getByText(/Reviewed: accept/).waitFor();
 // Change and reject are genuine persisted controls, not automatic money writes.
 await form.getByRole("combobox").selectOption("change");await form.locator('[name="amount"]').fill("200000");await form.locator('[name="reason"]').fill("Fictional staff considered campaign horizon.");await form.getByRole("checkbox").check();await form.getByRole("button",{name:"Save opportunity decision"}).click();await form.getByText(/Reviewed: change, additional ask \$200,000/).waitFor();
 await form.getByRole("combobox").selectOption("reject");await form.locator('[name="reason"]').fill("Fictional donor not ready for another ask.");await form.getByRole("checkbox").check();await form.getByRole("button",{name:"Save opportunity decision"}).click();await form.getByText(/Reviewed: reject/).waitFor();
 await form.getByRole("checkbox").check();await form.getByRole("button",{name:"Save opportunity decision"}).click();await form.getByText(/Reviewed: accept/).waitFor();
 await save();
 await page.getByRole("button",{name:"Settings & account",exact:true}).click();await page.getByRole("button",{name:"Refresh this campaign from a constituent file",exact:true}).click();
 const upload=page.locator("section").filter({has:page.getByRole("heading",{name:"Refresh constituent file",exact:true})}).last();
 const csv=Buffer.from("Prospect ID,Addressee / full name,Campaign gift or pledge amount,Gift or pledge\nA,Fictional Evidence Donor,120000,Pledge");
 await upload.locator('input[type="file"]').setInputFiles({name:"fictional-refresh.csv",mimeType:"text/csv",buffer:csv});
 const reconcile=page.getByRole("combobox",{name:"Reconcile Fictional Evidence Donor",exact:true});
 await reconcile.waitFor();assert.equal(await page.getByRole("button",{name:"Apply reviewed refresh",exact:true}).isDisabled(),true);
 await reconcile.selectOption("manual");await page.getByRole("button",{name:"Apply reviewed refresh",exact:true}).click();
 await page.getByText(/Money reconciliation HELD \/ UNRESOLVED/).waitFor();
 // Reopen the held review and explicitly replace import-managed only.
 await page.getByRole("button",{name:"Refresh this campaign from a constituent file",exact:true}).click();
 await upload.locator('input[type="file"]').setInputFiles({name:"fictional-refresh-reviewed.csv",mimeType:"text/csv",buffer:csv});
 await reconcile.selectOption("replace");await page.screenshot({path:dir+"/reconciliation-reviewed.png",fullPage:true});
 await page.getByRole("button",{name:"Apply reviewed refresh",exact:true}).click();
 await page.getByRole("button",{name:"Close settings",exact:true}).click();
 await page.getByText(/Evidence changed. Previous decision is inactive/).waitFor();
 await page.getByRole("button",{name:"Campaign Donors",exact:true}).click();
 await page.getByRole("cell",{name:"$123,000",exact:true}).waitFor();
 await page.getByRole("cell",{name:"$122,000",exact:true}).waitFor();
 await save();await page.reload();await page.getByRole("button",{name:"Hide setup",exact:true}).click();
 const persisted=await page.evaluate(async()=> (await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns[0]);
 assert.deepEqual(persisted.gifts.filter(g=>g.origin!=="import").map(g=>[g.amount,g.kind,g.origin]),[[1000,"gift","manual"],[2000,"pledge",undefined]]);
 assert.equal(persisted.reconciliation.entries[0].choice,"replace");assert.equal(persisted.opportunities.a.action,"accept");
 await page.getByRole("button",{name:"Prospects",exact:true}).click();await page.getByRole("button",{name:"Declined",exact:true}).click();await page.getByRole("cell",{name:"Fictional Declined Prospect",exact:true}).waitFor();
 await page.getByRole("button",{name:"Campaign Donors",exact:true}).click();
 await page.setViewportSize({width:390,height:1000});await page.getByText(/Additional-gift opportunity review/).click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:dir+"/review-mobile-390.png",fullPage:true});
 assert.deepEqual(errors,[]);fs.writeFileSync(dir+"/result.json",JSON.stringify({passed:true,mode:"actual built local HTTPS + fictional memory accounts; fictional stored DonorSearch-like evidence seeded over authorized API, NO screening calls",checks:["pending not seated","sample unassigned","accept/change/reject","actual chart export","save/reload","manual HELD status","explicit import replacement retains manual+unknown","changed evidence invalidates acceptance","390 no horizontal overflow"],finalGifts:persisted.gifts,pageErrors:errors},null,2));console.log("PASS actual review/reconciliation controls, persistence, chart export, protected money, stale evidence, mobile");
})().catch(async e=>{console.error(e);if(page)await page.screenshot({path:dir+"/failure.png",fullPage:true}).catch(()=>{});process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(proxy)proxy.close();app.kill()});
