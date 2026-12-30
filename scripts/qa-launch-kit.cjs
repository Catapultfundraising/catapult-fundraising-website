// Actual built local HTTPS product controls, fictional account/data; no AI/provider calls.
const {chromium}=require("/workspace/qa/node_modules/playwright");
const {spawn}=require("node:child_process"),fs=require("node:fs"),https=require("node:https"),http=require("node:http"),assert=require("node:assert/strict");
const dir="/workspace/phase-2-kit-ui-evidence";fs.mkdirSync(dir,{recursive:true});
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3200"],{env:{...process.env,CP_STORE:"memory",PORTAL_WRITE_SECRET:"fictional-local-review-signing-secret-only"},stdio:["ignore","pipe","pipe"]});
let browser,proxy,page;
(async()=>{
 await new Promise((resolve,reject)=>{app.stdout.on("data",d=>{if(String(d).includes("Ready"))resolve()});app.stderr.on("data",d=>fs.appendFileSync(dir+"/server.log",d));app.on("exit",c=>reject(Error("server exit "+c)))});
 proxy=https.createServer({key:fs.readFileSync("/workspace/access-tls/key.pem"),cert:fs.readFileSync("/workspace/access-tls/cert.pem")},(req,res)=>{const up=http.request({hostname:"127.0.0.1",port:3200,path:req.url,method:req.method,headers:{...req.headers,"x-forwarded-proto":"https"}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});up.on("error",()=>{res.writeHead(502);res.end()});req.pipe(up)});
 await new Promise(r=>proxy.listen(3443,r));browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000}});page=await context.newPage();page.setDefaultTimeout(30000);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto("https://localhost:3443/campaign-platform-preview");
 await page.getByLabel("Account email").fill("board-kit-review@example.invalid");await page.getByPlaceholder("Password",{exact:true}).fill("fictional-review-password");await page.getByRole("button",{name:"Create account",exact:true}).click();await page.getByText("Signed in as",{exact:false}).waitFor();
 await page.getByLabel("Organization",{exact:true}).fill("Fictional Learning and Community Center");await page.getByLabel("Campaign goal ($100,000 to $500,000,000)",{exact:true}).fill("2500000");await page.getByRole("button",{name:"Create campaign & start setup (no donor file yet)",exact:true}).click();await page.getByRole("button",{name:"Hide setup",exact:true}).click();
 await page.getByText("Saved to your account",{exact:true}).first().waitFor();
 const logo="data:image/png;base64,"+fs.readFileSync("scripts/fixtures/campaign-onboarding-logo.png","base64");
 const seed=await page.evaluate(async logo=>{
  const t=(await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns[0];
  t.constituents=[{cptid:100001,recordKey:"a",name:"Fictional Committed Donor",state:"NV",given:300000},{cptid:100002,recordKey:"b",name:"Fictional Open Prospect",state:"NV",given:0}];
  t.gifts=[{donor:"Fictional Committed Donor",kind:"gift",amount:100000,date:null,origin:"manual"},{donor:"Fictional Committed Donor",kind:"pledge",amount:200000,date:null,origin:"manual"}];t.edits={b:{ask:100000}};t.nextCptid=100003;
  const info={orgName:"Fictional Learning and Community Center",projectName:"Room to Learn",mission:"Our supplied mission supports local learning.",need:"Families need more room for learning.",story:"Our center opened in 2014.",project:"The campaign will renovate learning rooms.",location:"Fictional City, NV",founded:"2014",timeline:"Dates under review",budget:[{label:"Renovation",amount:2500000}],impact:["180 students served in 2025."],leadership:[{name:"Fictional Chair",role:"Board chair",bio:"Supplied biography."}],naming:[],pledgeYears:5,contactName:"Fictional Contact",contactEmail:"campaign@example.invalid",facts:["180 students served in 2025."],extraFaqs:[],docs:[{name:"private",text:"PRIVATE 48271 SUPPORTING FILE MUST NOT APPEAR"}],survey:{questions:[],responses:[]},setup:{version:1,step:6,complete:true,values:{primary:"#174D43",accent:"#B28C46",goalStatus:"preliminary"},attachments:[],logo}};
  info.caseDraft={document:{title:"A deliberately edited case for the Fictional Learning and Community Center",sections:[{heading:"Why this matters",paras:Array.from({length:14},(_,i)=>`Manual paragraph ${i+1}. The center's campaign information belongs in this saved case. Staff have deliberately edited this narrative, and it must remain intact when financial goals or approved facts change. This paragraph is fictional and is used only to test the full printable campaign kit.`)}]},source:"old supplied source",generatedAt:""};
  t.info=info;const r=await fetch("/api/campaign-platform/campaigns",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(t)});return {status:r.status,gifts:t.gifts};
 },logo);assert.equal(seed.status,200);
 async function ready(){await page.getByText(/Gift opportunity review \(/).waitFor();const hide=page.getByRole("button",{name:"Hide setup",exact:true});if(await hide.isVisible())await hide.click();}
 async function tab(name){await page.getByRole("button",{name,exact:true}).click()}
 async function save(){await tab("Settings & account");await tab("Save campaign");await page.getByText("Saved to your account",{exact:true}).first().waitFor();await tab("Close settings");}
 async function download(name,file){const d=page.waitForEvent("download");await page.getByRole("button",{name,exact:true}).click();await(await d).saveAs(dir+"/"+file);}
 await page.reload();await ready();await tab("Board Kit");
 await page.getByRole("heading",{name:"Board campaign kit",exact:true}).waitFor();assert.match(await page.locator("main").last().innerText(),/\$300,000/);
 await tab("Add next action");const action=page.getByRole("group",{name:"Action 1",exact:true});
 await action.getByLabel("Action",{exact:true}).fill("Review the revised case with the board");await action.getByLabel("Owner",{exact:true}).fill("Fictional Campaign Chair");await action.getByLabel("Due date (not set if blank)",{exact:true}).fill("2027-01-15");await action.getByRole("combobox").selectOption("in_progress");await action.getByLabel("Notes",{exact:true}).fill("Fictional internal review, no external publication.");
 await page.getByLabel("Review/version label").fill("First board packet review");await tab("Record review and kit version");await save();await page.reload();await ready();await tab("Board Kit");await page.getByText("Latest: First board packet review",{exact:false}).waitFor();
 assert.equal(await page.getByLabel("Owner",{exact:true}).inputValue(),"Fictional Campaign Chair");
 await page.screenshot({path:dir+"/board-kit-desktop.png",fullPage:true});
 await download("Download board PDF","fictional-board-kit.pdf");await download("Actions Excel","fictional-next-actions.xlsx");await download("Actions PDF","fictional-next-actions.pdf");
 await tab("Campaign Info");await page.getByLabel("The need: what problem this campaign answers").fill("Updated approved need: additional classroom space.");
 await tab("Board Kit");await page.getByText("need changed",{exact:true}).waitFor();assert.match(await page.locator("main").last().innerText(),/Case text is based on older source facts/);
 await page.screenshot({path:dir+"/board-kit-changed-facts.png",fullPage:true});await save();
 await tab("Case + FAQ");const caseCard=page.locator("section").filter({has:page.getByRole("heading",{name:"Case for support",exact:true})});const faqCard=page.locator("section").filter({has:page.getByRole("heading",{name:"Frequently asked questions",exact:true})});
 let d=page.waitForEvent("download");await caseCard.getByRole("button",{name:"Download PDF",exact:true}).click();await(await d).saveAs(dir+"/fictional-case.pdf");
 d=page.waitForEvent("download");await faqCard.getByRole("button",{name:"Download PDF",exact:true}).click();await(await d).saveAs(dir+"/fictional-faq.pdf");
 d=page.waitForEvent("download");await caseCard.getByRole("button",{name:"Download Word",exact:true}).click();await(await d).saveAs(dir+"/fictional-case.docx");
 const saved=await page.evaluate(async()=> (await(await fetch("/api/campaign-platform/campaigns")).json()).campaigns[0]);
 assert.deepEqual(saved.gifts,seed.gifts);assert.equal(saved.info.caseDraft.document.sections[0].paras.length,14);assert.equal(saved.info.kit.versions.length,1);assert.equal(saved.info.kit.actions[0].due,"2027-01-15");
 await tab("Board Kit");await page.setViewportSize({width:390,height:1000});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:dir+"/board-kit-mobile-390.png",fullPage:true});assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+"/result.json",JSON.stringify({passed:true,mode:"actual built local HTTPS; fictional account/saved campaign only; no AI/provider",checks:["real signup/create","saved client logo/manual14paragraphcase/mixed100kcash+200koutstanding","actual next-action entry and version record","account save/reload","changed facts compare without manual narrative replacement","actual combined board/case/FAQ/actionPDFs,actionsXLSX,caseWord downloads","390 no overflow","money/identities/manual edits retained"],pageErrors:errors},null,2));
 console.log("PASS actual campaign kit UI/save/reopen/download/changed-facts/manual-edit retention/mobile");
})().catch(async e=>{console.error(e);if(page)await page.screenshot({path:dir+"/failure.png",fullPage:true}).catch(()=>{});process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(proxy)proxy.close();app.kill()});
