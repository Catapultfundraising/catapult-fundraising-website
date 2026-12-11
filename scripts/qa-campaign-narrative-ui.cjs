// Real built HTTPS UI path; local fictional accounts only. Deterministic AI wire stub is disclosed in result.
const {chromium}=require("/workspace/qa/node_modules/playwright");
const assert=require("node:assert/strict"),fs=require("node:fs");
const dir="/workspace/report-format-ui-evidence",before=process.env.CP_QA_BEFORE==="1";
fs.mkdirSync(dir,{recursive:true});
const title="Fictional Harbor Learning Center";
const fixture=JSON.stringify({title:"Room to Learn",sections:[{heading:"A Place for Families",paragraphs:[{text:"Families need a quiet place to read and study together. Our center will create a reading room and provide books for local families.",factIds:["need","project"]}]},{heading:"Learning Together",paragraphs:[{text:"Our center offers weekly reading sessions for families in the harbor neighborhood. In 2025, 120 learners attended reading sessions.",factIds:["story","impact0"]}]}]});
const provider=require("node:http").createServer((req,res)=>{let body="";req.on("data",c=>body+=c);req.on("end",()=>{const b=JSON.parse(body);assert.equal(b.action,"assist");assert.equal(b.purpose,"draft");res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify({text:fixture}));});}).listen(3250,"127.0.0.1");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]}),context=await browser.newContext({ignoreHTTPSErrors:true,acceptDownloads:true,viewport:{width:1440,height:1050}}),page=await context.newPage();page.setDefaultTimeout(20000);globalThis.debugPage=page;
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("https://localhost:3443/campaign-platform-preview");
 await page.getByLabel("Account email").fill(`report-qa-${Date.now()}@example.invalid`);await page.getByPlaceholder("Password",{exact:true}).fill("fictional-report-test-123");await page.getByRole("button",{name:"Create account",exact:true}).click();await page.getByText("Signed in as",{exact:false}).waitFor();
 await page.getByRole("button",{name:"Create campaign & start setup (no donor file yet)",exact:true}).click();await page.getByRole("button",{name:"Hide setup",exact:true}).waitFor();
 // Real uploaded logo on the guided setup path.
 const logo=Buffer.from((await page.evaluate(()=>{const c=document.createElement("canvas");c.width=300;c.height=90;const x=c.getContext("2d");x.fillStyle="#0e1e31";x.fillRect(0,0,300,90);x.fillStyle="#fff";x.font="bold 36px Arial";x.fillText("FHC",100,58);return c.toDataURL("image/png");})).split(",")[1],"base64");
 await page.locator('input[type=file][accept="image/png,image/jpeg"]').setInputFiles({name:"fictional-logo.png",mimeType:"image/png",buffer:logo});
 await page.getByRole("button",{name:"Hide setup",exact:true}).click();
 await page.getByRole("button",{name:"Campaign Info",exact:true}).click();
 await page.getByLabel("Organization name",{exact:true}).fill(title);
 await page.getByLabel("Campaign or project name",{exact:true}).fill("Room to Learn");
 await page.getByLabel("Mission",{exact:true}).fill("Help local families build reading skills.");
 await page.getByLabel("Organization story: who you serve, how long, how many",{exact:true}).fill("Our center offers weekly reading sessions for families in the harbor neighborhood.");
 await page.getByLabel("The need: what problem this campaign answers",{exact:true}).fill("Families need a quiet place to read and study together.");
 await page.getByLabel("What the campaign will build or fund",{exact:true}).fill("Create a reading room and provide books for local families.");
 await page.getByLabel("Results or impact, one per line (with numbers and year)",{exact:true}).fill("120 learners attended reading sessions in 2025.");
 await page.getByRole("button",{name:"Save campaign",exact:true}).click();await page.getByText("Saved to your account",{exact:false}).first().waitFor();
 await page.getByRole("button",{name:"Case + FAQ",exact:true}).click();
 const panel=page.locator("section").filter({has:page.getByRole("heading",{name:"Case for support",exact:true})}).last();
 await panel.scrollIntoViewIfNeeded();
 if(before){await panel.screenshot({path:dir+"/case-before.png"});await browser.close();provider.close();console.log("PASS baseline892 actual account/create/info/case user path captured");return;}
 const draftResponse=page.waitForResponse(r=>r.url().includes("/api/campaign-platform/drafts")&&r.request().method()==="POST");
 await page.getByRole("button",{name:"Draft case summary with AI",exact:true}).click();
 const dr=await draftResponse;assert.equal(dr.status(),200,await dr.text());
 await page.getByText("AI draft prepared from your saved campaign facts.",{exact:false}).waitFor();
 await panel.screenshot({path:dir+"/case-after.png"});
 await page.getByText("Edit case summary paragraphs",{exact:true}).click();
 const paragraphs=page.getByLabel("Paragraphs (blank line between paragraphs)",{exact:false}).first();
 await paragraphs.fill("Families need a quiet place to read and study together.\n\nThe new reading room will give neighbors a welcoming place to learn. Client-reviewed sentence.");
 await page.getByRole("button",{name:"Save campaign",exact:true}).click();await page.getByText("Saved to your account",{exact:false}).first().waitFor();
 let download=page.waitForEvent("download");await panel.getByRole("button",{name:"Download Word",exact:true}).click();await(await download).saveAs(dir+"/case-summary.docx");
 await page.reload();await page.getByRole("button",{name:"Hide setup",exact:true}).click();await page.getByRole("button",{name:"Case + FAQ",exact:true}).click();await page.locator("p").filter({hasText:"Client-reviewed sentence."}).first().waitFor();
 // Actual setup sample PDF/XLSX downloads use the same campaign and uploaded logo.
 await page.getByRole("button",{name:"Complete campaign setup",exact:true}).click();await page.getByRole("button",{name:"7. Review",exact:true}).click();
 download=page.waitForEvent("download",{timeout:60000});await page.getByRole("button",{name:"Download sample PDF",exact:true}).click();await(await download).saveAs(dir+"/setup-gift-chart.pdf");
 download=page.waitForEvent("download",{timeout:60000});await page.getByRole("button",{name:"Download sample XLSX",exact:true}).click();await(await download).saveAs(dir+"/setup-gift-chart.xlsx");
 const ExcelJS=require("exceljs"),book=new ExcelJS.Workbook();await book.xlsx.readFile(dir+"/setup-gift-chart.xlsx");assert.deepEqual(book.worksheets[0].getRow(5).values.slice(1),["Gifts","Gift level","Value","Cumulative","Prospects","Giving tier"]);
 const {extractText}=await import("unpdf"),pdfText=await extractText(new Uint8Array(fs.readFileSync(dir+"/setup-gift-chart.pdf")),{mergePages:false});assert.equal(pdfText.totalPages,2);assert.ok(pdfText.text.every(t=>t.includes("Powered by Catapult Launch")));assert.doesNotMatch(pdfText.text.join(" "),/SAMPLE|Talk it through/);
 await page.getByRole("button",{name:"Hide setup",exact:true}).click();
 await page.getByRole("button",{name:"Website",exact:true}).click();
 // Create a real JPEG using canvas, then exercise actual upload/normalization controls.
 const photoData=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=800;c.height=500;const x=c.getContext("2d");x.fillStyle="#eee7d7";x.fillRect(0,0,800,500);x.fillStyle="#0e1e31";x.fillRect(75,75,650,350);x.fillStyle="#b28c46";x.fillRect(120,120,560,25);return c.toDataURL("image/jpeg");});
 await page.getByLabel("Upload website photograph",{exact:true}).setInputFiles({name:"fictional-reading-room.jpg",mimeType:"image/jpeg",buffer:Buffer.from(photoData.split(",")[1],"base64")});
 const alt=page.getByLabel("Alternative text (required for public use)",{exact:true});await alt.waitFor();await alt.fill("Illustration of a reading room wall");await page.getByLabel("Caption",{exact:true}).fill("Fictional room illustration for preview testing.");
 const frame=page.frameLocator('iframe[title="Website preview"]');
 assert.equal(await frame.locator("figure").count(),0,"new photo private by default");
 await page.getByLabel("Placement",{exact:false}).selectOption("hero");
 await page.getByLabel("Approved for this public campaign page",{exact:true}).check();await frame.locator("figure").waitFor();
 await page.getByRole("button",{name:"Save campaign",exact:true}).click();await page.getByText("Saved to your account",{exact:false}).first().waitFor();
 const webResponse=page.waitForResponse(r=>r.url().includes("/api/campaign-platform/drafts")&&r.request().method()==="POST");await page.getByRole("button",{name:"Draft website with AI",exact:true}).click();assert.equal((await webResponse).status(),200);
 await page.getByText("AI draft prepared from your saved campaign facts.",{exact:false}).waitFor();
 await page.getByRole("button",{name:"Save campaign",exact:true}).click();await page.getByText("Saved to your account",{exact:false}).first().waitFor();
 await page.locator('iframe[title="Website preview"]').screenshot({path:dir+"/website-after.png"});
 download=page.waitForEvent("download");await page.getByRole("button",{name:"Download page",exact:true}).click();await(await download).saveAs(dir+"/campaign-page.html");
 const html=fs.readFileSync(dir+"/campaign-page.html","utf8");assert.match(html,/data:image\/jpeg;base64/);assert.match(html,/Fictional room illustration/);assert.match(html,/Powered by Catapult Launch/);assert.doesNotMatch(html,/<script/i);
 await page.reload();await page.getByRole("button",{name:"Hide setup",exact:true}).click();await page.getByRole("button",{name:"Website",exact:true}).click();await page.getByLabel("Alternative text (required for public use)",{exact:true}).waitFor();assert.equal(await page.getByLabel("Alternative text (required for public use)",{exact:true}).inputValue(),"Illustration of a reading room wall");await page.frameLocator('iframe[title="Website preview"]').locator("figure").waitFor();
 // Invalid upload is rejected without replacing the persisted photograph.
 await page.getByLabel("Upload website photograph",{exact:true}).setInputFiles({name:"fake.jpg",mimeType:"image/jpeg",buffer:Buffer.from("<svg>not a JPEG</svg>")});await page.getByText("This file is not a PNG or JPEG image.",{exact:true}).waitFor();assert.equal(await page.getByLabel("Alternative text (required for public use)",{exact:true}).count(),1);
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"mobile390 no overflow");await page.screenshot({path:dir+"/website-mobile.png",fullPage:true});
 assert.deepEqual(errors,[]);
 fs.writeFileSync(dir+"/result.json",JSON.stringify({pass:true,mode:"actual built local HTTPS UI; fictional accounts + deterministic provider wire (not a live AI claim)",checks:["account/create/info real controls","case AI button -> actual protected route200","editable paragraphs persisted after reload","actual Word download","real JPEG normalization upload","private by default","alt/caption/public/placement persisted","website AI button -> actual protected route200","actual downloadable self-contained HTML/photos/attribution","invalid MIME spoof rejected","390px no overflow"],pageErrors:errors},null,2));
 await browser.close();provider.close();console.log("PASS actual built HTTPS paragraph/photo/download/save/reopen path; provider stub disclosed");
})().catch(async e=>{if(globalThis.debugPage)fs.writeFileSync(dir+"/failure-dom.html",await globalThis.debugPage.content());console.error(e);process.exit(1)});
