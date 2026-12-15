// Actual built LOCAL Launch controls. Fictional memory account, no AI/provider/credit/order calls.
const {chromium}=require("/workspace/qa/node_modules/playwright");
const {spawn}=require("node:child_process"),fs=require("node:fs"),https=require("node:https"),http=require("node:http"),assert=require("node:assert/strict");
const dir="/workspace/pdf-word-evidence/ui";fs.mkdirSync(dir+"/downloads",{recursive:true});
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3200"],{env:{...process.env,CP_STORE:"memory",PORTAL_WRITE_SECRET:"fictional-local-services-secret-only"},stdio:["ignore","pipe","pipe"]});
let browser,proxy,page;
(async()=>{
 await new Promise((resolve,reject)=>{app.stdout.on("data",d=>{if(String(d).includes("Ready"))resolve()});app.stderr.on("data",d=>fs.appendFileSync(dir+"/server.log",d));app.on("exit",c=>reject(Error("server exit "+c)))});
 proxy=https.createServer({key:fs.readFileSync("/workspace/access-tls/key.pem"),cert:fs.readFileSync("/workspace/access-tls/cert.pem")},(req,res)=>{
  const up=http.request({hostname:"127.0.0.1",port:3200,path:req.url,method:req.method,headers:{...req.headers,"x-forwarded-proto":"https"}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});up.on("error",()=>{res.writeHead(502);res.end()});req.pipe(up);
 });
 await new Promise(r=>proxy.listen(3443,r));browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({ignoreHTTPSErrors:true,acceptDownloads:true,viewport:{width:1440,height:1000}});page=await context.newPage();page.setDefaultTimeout(30000);
 const errors=[],requests=[],downloads=[];page.on("pageerror",e=>errors.push(e.message));
 page.on("request",r=>{if(r.url().includes("/api/campaign-platform/services"))requests.push(JSON.parse(r.postData()||"{}"));});
 async function download(control,label) {
  const wait=page.waitForEvent("download");await control.click();const d=await wait;
  await d.saveAs(dir+"/downloads/"+label+"-"+d.suggestedFilename());downloads.push({label,name:d.suggestedFilename()});
 }
 await page.goto("https://localhost:3443/campaign-platform-preview");
 await page.getByLabel("Account email").fill("word-twins-review@example.invalid");await page.getByPlaceholder("Password",{exact:true}).fill("fictional-review-password");
 await page.getByRole("button",{name:"Create account",exact:true}).click();await page.getByText("Signed in as",{exact:false}).waitFor();
 await page.getByLabel("Organization",{exact:true}).fill("Fictional Word Reports Center");
 const csv=[
  ["Prospect ID","Addressee / full name","Home city","Home state","Home address line 1","Home address line 2","Home zip / zip + four","Business name","Business position","Personal email","Special interest (how they became involved)","Board","Campaign gift or pledge amount","Gift or pledge"],
  ["F001","Fictional Anne Example","Fictional City","NV","10 Fictional Way","Unit 2","00000","Fictional Employer","Director","anne@example.invalid","Client-supplied arts interest","No","1200","Gift"],
  ["F002","Fictional Bea Example","Second City","CA","","","","","","","","","",""],
 ].map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join(",")).join("\n");
 await page.locator('input[type="file"]').first().setInputFiles({name:"fictional-word-records.csv",mimeType:"text/csv",buffer:Buffer.from(csv)});
 await page.getByText("2 rows found.",{exact:false}).waitFor();await page.getByRole("button",{name:"Create campaign with this donor file",exact:true}).click();
 await page.getByText("Saved to your account",{exact:true}).first().waitFor();
 const setup=page.getByRole("region",{name:"Campaign setup"});
 await page.getByLabel("Client logo (PNG/JPG)").setInputFiles("/workspace/fictional-logo.png");
 await page.getByAltText("Fictional Word Reports Center logo",{exact:true}).waitFor();
 await setup.getByRole("button",{name:"7. Review",exact:true}).click();
 await download(setup.getByRole("button",{name:"Download sample Word",exact:true}),"setup");
 await page.getByRole("button",{name:"Hide setup",exact:true}).click();await page.getByText("Saved to your account",{exact:true}).first().waitFor();
 await page.getByRole("textbox",{name:"Search all donors",exact:true}).fill("Fictional Anne");
 await page.getByRole("button",{name:/Fictional Anne Example/}).first().click();
 const record=page.locator('[data-testid="demo-record"]');await record.getByRole("button",{name:"Request PIR",exact:true}).click();
 const panel=page.getByRole("dialog");const pir=panel.locator("form");await pir.getByLabel("City",{exact:true}).waitFor();
 await panel.evaluate(el=>Promise.all(el.getAnimations().map(animation=>animation.finished.catch(()=>{}))));
 assert.doesNotMatch(await panel.textContent(),/survey|calling scope/i);
 assert.equal(await pir.getByLabel("Address (optional)",{exact:true}).inputValue(),"10 Fictional Way, Unit 2, 00000");
 assert.equal(await pir.getByLabel("Employer / organization (optional)",{exact:true}).inputValue(),"Fictional Employer · Director");
 assert.match(await pir.locator('[name="relationship"]').inputValue(),/Board membership: No/);
 assert.match(await pir.locator('[name="notes"]').inputValue(),/anne@example.invalid/);
 await pir.getByLabel("City",{exact:true}).fill("Edited fictional city");await pir.locator("select").selectOption({label:"Fictional Bea Example"});
 assert.equal(await pir.getByLabel("City",{exact:true}).inputValue(),"Second City");
 await pir.locator("select").selectOption({label:"Fictional Anne Example"});assert.equal(await pir.getByLabel("City",{exact:true}).inputValue(),"Edited fictional city");
 assert.equal(requests.length,0,"opening/prefill/switch sends no request");
 await page.screenshot({path:dir+"/pir-prefill-desktop.png",animations:"disabled"});
 await pir.getByRole("button",{name:"Save PIR intake · not an order",exact:true}).click();
 await panel.getByRole("heading",{name:"PIR: Fictional Anne Example · Saved intake · NOT SENT",exact:true}).waitFor();
 await page.keyboard.press("Escape");await panel.waitFor({state:"hidden"});
 // Shared table control uses exactly the displayed rows, including numerical amounts.
 await page.getByRole("button",{name:"Gift Chart + GC2P",exact:true}).click();
 await download(page.getByRole("button",{name:"Word",exact:true}),"gift-chart");
 await page.screenshot({path:dir+"/gift-chart-word-control.png",fullPage:true});
 await page.getByRole("button",{name:"Board Kit",exact:true}).click();
 await download(page.getByRole("button",{name:"Download board Word",exact:true}),"board-kit");
 await download(page.getByRole("button",{name:"Actions Word",exact:true}),"actions");
 await page.getByRole("button",{name:"Case + FAQ",exact:true}).click();
 const caseSection=page.locator("section").filter({has:page.getByRole("heading",{name:"Case for support",exact:true})});
 const faqSection=page.locator("section").filter({has:page.getByRole("heading",{name:"Frequently asked questions",exact:true})});
 await download(caseSection.getByRole("button",{name:"Download Word",exact:true}),"case");
 await download(faqSection.getByRole("button",{name:"Download Word",exact:true}),"faq");
 await page.setViewportSize({width:390,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:dir+"/word-controls-mobile-390.png",fullPage:true});
 const stored=await page.evaluate(async()=> (await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns[0]);
 assert.equal(stored.gifts[0].amount,1200);assert.equal(stored.constituents[0].name,"Fictional Anne Example");assert.deepEqual(errors,[]);
 assert.ok(requests.every(r=>["preparePir","list"].includes(r.op)),"no payment/dispatch/credit operation");
 assert.equal(downloads.length,6);
 fs.writeFileSync(dir+"/result.json",JSON.stringify({passed:true,mode:"actual built LOCAL HTTPS controls; fictional memory account, not live PI",downloads,serviceRequests:requests.map(r=>({op:r.op,cptid:r.cptid})),originalMoney:1200,pageErrors:errors},null,2));
 console.log("PASS actual LOCAL Word twins: six real downloads from setup/chart/board/actions/case/FAQ, scoped editable PIR prefill and NOT SENT save, preserved money, mobile contained, no provider/commerce.");
})().catch(async e=>{console.error(e);if(page)await page.screenshot({path:dir+"/failure.png",fullPage:true}).catch(()=>{});process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(proxy)proxy.close();app.kill()});
