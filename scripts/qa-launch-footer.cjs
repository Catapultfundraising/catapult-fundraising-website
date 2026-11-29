// Actual built UI controls; fictional local memory store only. No provider calls.
const {chromium}=require("/workspace/qa/node_modules/playwright");
const {spawn}=require("node:child_process"),fs=require("node:fs"),https=require("node:https"),http=require("node:http"),assert=require("node:assert/strict");
const dir="/workspace/footer-evidence";fs.mkdirSync(dir,{recursive:true});
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3200"],{env:{...process.env,CP_STORE:"memory",PORTAL_WRITE_SECRET:"fictional-local-parity-signing-secret-only"},stdio:["ignore","pipe","pipe"]});
let browser,proxy;
(async()=>{
 await new Promise((resolve,reject)=>{app.stdout.on("data",d=>{if(String(d).includes("Ready"))resolve()});app.stderr.on("data",d=>fs.appendFileSync(dir+"/server.log",d));app.on("exit",c=>reject(Error("server exit "+c)))});
 proxy=https.createServer({key:fs.readFileSync("/workspace/access-tls/key.pem"),cert:fs.readFileSync("/workspace/access-tls/cert.pem")},(req,res)=>{const up=http.request({hostname:"127.0.0.1",port:3200,path:req.url,method:req.method,headers:{...req.headers,"x-forwarded-proto":"https"}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});up.on("error",()=>{res.writeHead(502);res.end()});req.pipe(up)});
 await new Promise(r=>proxy.listen(3443,r));
 browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(20000);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("https://localhost:3443/campaign-platform-preview#invite=fictional-FOOTER-OPAQUE");
 await page.getByRole("heading",{name:"Private campaign invitation",exact:true}).waitFor();
 assert.equal(new URL(page.url()).hash,"");
 const footer=page.locator("footer").filter({has:page.getByRole("heading",{name:"Get in Touch",exact:true})});
 await footer.getByRole("link",{name:"Capital Campaign Consulting",exact:true}).waitFor();
 for(const width of [1440,390]){await page.setViewportSize({width,height:1000});await footer.scrollIntoViewIfNeeded();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await footer.screenshot({path:dir+"/footer-"+width+".png"});}
 const anchors=await footer.locator('a[href^="https://catapultfr.com/"]').evaluateAll(xs=>xs.map(a=>({href:a.href,target:a.target,rel:a.rel,policy:a.referrerPolicy})));
 assert.equal(anchors.length,28);for(const a of anchors){assert.equal(a.target,"_blank");assert.equal(a.rel,"noopener noreferrer");assert.equal(a.policy,"no-referrer");}
 await new Promise((resolve,reject)=>{const qa=spawn(process.execPath,["scripts/qa-campaign-preview-privacy.cjs"],{env:{...process.env,CP_PRIVACY_QA_ORIGIN:"https://localhost:3443"},stdio:"inherit"});qa.on("exit",code=>code===0?resolve():reject(Error("privacy QA failed "+code)));});
 assert.deepEqual(errors,[]);fs.writeFileSync(dir+"/result.json",JSON.stringify({pass:true,actualBuiltFooter:true,safeLinks:anchors.length,viewportNoOverflow:[1440,390],initialInviteScrubbed:true,pageErrors:errors},null,2));console.log("PASS actual built shared footer desktop/mobile safe links + existing accepted-consent token/privacy QA");
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(proxy)proxy.close();app.kill()});
