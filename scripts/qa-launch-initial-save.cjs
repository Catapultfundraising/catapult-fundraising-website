// Actual built LOCAL browser path; fictional memory account, controlled initial save failure/latency.
const {chromium}=require("/workspace/qa/node_modules/playwright"),{spawn}=require("node:child_process"),fs=require("node:fs"),https=require("node:https"),http=require("node:http"),assert=require("node:assert/strict");
const dir="/workspace/pdf-word-evidence/initial-ui";fs.mkdirSync(dir,{recursive:true});
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3200"],{env:{...process.env,CP_STORE:"memory",PORTAL_WRITE_SECRET:"fictional-local-services-secret-only"},stdio:["ignore","pipe","pipe"]});
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
let browser,proxy,page;
(async()=>{
 await new Promise((resolve,reject)=>{app.stdout.on("data",d=>{if(String(d).includes("Ready"))resolve()});app.stderr.on("data",d=>fs.appendFileSync(dir+"/server.log",d));app.on("exit",c=>reject(Error("server exit "+c)))});
 proxy=https.createServer({key:fs.readFileSync("/workspace/access-tls/key.pem"),cert:fs.readFileSync("/workspace/access-tls/cert.pem")},(req,res)=>{const up=http.request({hostname:"127.0.0.1",port:3200,path:req.url,method:req.method,headers:{...req.headers,"x-forwarded-proto":"https"}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});up.on("error",()=>{res.writeHead(502);res.end()});req.pipe(up)});
 await new Promise(r=>proxy.listen(3443,r));browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 page=await browser.newPage({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000}});page.setDefaultTimeout(30000);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("https://localhost:3443/campaign-platform-preview");await page.getByLabel("Account email").fill("initial-save-review@example.invalid");await page.getByPlaceholder("Password",{exact:true}).fill("fictional-review-password");
 await page.getByRole("button",{name:"Create account",exact:true}).click();await page.getByText("Signed in as",{exact:false}).waitFor();await page.getByLabel("Organization",{exact:true}).fill("Fictional Initial Save Center");
 const first=deferred(),releaseFirst=deferred(),second=deferred(),releaseSecond=deferred();let calls=0;const bodies=[];
 await page.route("**/api/campaign-platform/campaigns",async route=>{
  if(route.request().method()!=="POST")return route.continue();
  bodies.push(JSON.parse(route.request().postData()));calls++;
  if(calls===1){first.resolve();await releaseFirst.promise;return route.fulfill({status:500,contentType:"application/json",body:JSON.stringify({error:"Fictional controlled initial save failure"})})}
  if(calls===2){second.resolve();await releaseSecond.promise;const response=await route.fetch();return route.fulfill({response})}
  return route.continue();
 });
 await page.getByRole("button",{name:"Create campaign & start setup (no donor file yet)",exact:true}).click();await first.promise;
 const gate=page.getByRole("region",{name:"Initial campaign save",exact:true});await gate.waitFor();
 assert.equal(await page.getByLabel("Client logo (PNG/JPG)").count(),0);assert.equal(await page.getByRole("region",{name:"Campaign setup"}).count(),0);
 assert.equal(await gate.getByRole("button",{name:"Saving new campaign…",exact:true}).isDisabled(),true);
 await page.screenshot({path:dir+"/initial-saving-no-editor.png",fullPage:true});
 releaseFirst.resolve();await gate.getByRole("button",{name:"Retry same campaign save",exact:true}).waitFor();assert.equal(await gate.getByRole("button",{name:"Retry same campaign save",exact:true}).isEnabled(),true);
 await page.screenshot({path:dir+"/failure-retry-same-campaign.png",fullPage:true});
 await gate.getByRole("button",{name:"Retry same campaign save",exact:true}).click();await second.promise;assert.equal(bodies[0].id,bodies[1].id);
 assert.equal(await page.getByLabel("Client logo (PNG/JPG)").count(),0);releaseSecond.resolve();await gate.waitFor({state:"hidden"});
 await page.getByLabel("Client logo (PNG/JPG)").setInputFiles("/workspace/fictional-logo.png");
 await page.getByAltText("Fictional Initial Save Center logo",{exact:true}).waitFor();await page.getByText("Saved to your account",{exact:true}).first().waitFor();
 const before=await page.evaluate(async()=>(await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns);
 assert.equal(before.length,1);assert.equal(before[0].id,bodies[0].id);assert.ok(before[0].info.setup.logo);
 await page.reload();await page.getByAltText("Fictional Initial Save Center logo",{exact:true}).waitFor();
 const after=await page.evaluate(async()=>(await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns);
 assert.equal(after[0].info.setup.logo,before[0].info.setup.logo);assert.equal(after.length,1);assert.deepEqual(errors,[]);
 await page.screenshot({path:dir+"/editable-logo-saved-reloaded.png",fullPage:true});
 fs.writeFileSync(dir+"/result.json",JSON.stringify({passed:true,mode:"actual built LOCAL HTTPS controls; fictional memory account",sameInitialCampaignId:bodies[0].id,initialAttempts:2,savedCampaigns:after.length,logoBytes:after[0].info.setup.logo.length,checks:["deferred initial save has no editable setup","controlled failure exposes enabled same-ID retry","retry hydrates authoritative ownership","then actual logo upload saves and survives reload","no duplicate campaign"],pageErrors:errors},null,2));
 console.log("PASS actual LOCAL create→saving gate→controlled failure→same-ID retry→editable setup→logo save→reload, one campaign and no page errors.");
})().catch(async e=>{console.error(e);if(page)await page.screenshot({path:dir+"/failure.png",fullPage:true}).catch(()=>{});process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(proxy)proxy.close();app.kill()});
