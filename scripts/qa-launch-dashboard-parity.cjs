// Actual built UI controls; fictional local memory store only. No provider calls.
const {chromium}=require("/workspace/qa/node_modules/playwright");
const {spawn}=require("node:child_process"),fs=require("node:fs"),https=require("node:https"),http=require("node:http"),assert=require("node:assert/strict");
const dir="/workspace/dashboard-parity-evidence";fs.mkdirSync(dir,{recursive:true});
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-p","3200"],{env:{...process.env,CP_STORE:"memory",PORTAL_WRITE_SECRET:"fictional-local-parity-signing-secret-only"},stdio:["ignore","pipe","pipe"]});
let browser,proxy;
(async()=>{
 await new Promise((resolve,reject)=>{app.stdout.on("data",d=>{if(String(d).includes("Ready"))resolve()});app.stderr.on("data",d=>fs.appendFileSync(dir+"/server.log",d));app.on("exit",c=>reject(Error("server exit "+c)))});
 proxy=https.createServer({key:fs.readFileSync("/workspace/access-tls/key.pem"),cert:fs.readFileSync("/workspace/access-tls/cert.pem")},(req,res)=>{const up=http.request({hostname:"127.0.0.1",port:3200,path:req.url,method:req.method,headers:{...req.headers,"x-forwarded-proto":"https"}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res)});up.on("error",()=>{res.writeHead(502);res.end()});req.pipe(up)});
 await new Promise(r=>proxy.listen(3443,r));
 browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1440,height:1000}}),page=await context.newPage();page.setDefaultTimeout(20000);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("https://localhost:3443/campaign-platform-preview");
 await page.getByLabel("Account email").fill("parity-ui@example.invalid");
 await page.getByPlaceholder("Password",{exact:true}).fill("fictional-parity-password");
 await page.getByRole("button",{name:"Create account",exact:true}).click();
 await page.getByText("Signed in as",{exact:false}).waitFor();
 await page.getByRole("button",{name:"Create campaign & start setup (no donor file yet)",exact:true}).click();
 await page.getByRole("button",{name:"Hide setup",exact:true}).click();
 const settings=page.getByRole("region",{name:"Launch settings and account"});
 const result={mode:"built local HTTPS, fictional actual UI signup/create/setup/settings; no AI or external writes",geometries:[],checks:[],errors};
 for(const width of [1440,1024,390]){
   await page.setViewportSize({width,height:1000});
   await page.getByLabel("Search all donors",{exact:true}).waitFor();
   assert.equal(await settings.isVisible(),false);
   const geometry=await page.evaluate(()=>{const s=document.querySelector('[aria-label="Search all donors"]'),h=s.closest("header"),r=h.getBoundingClientRect();return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,dashboardTop:r.top,dashboardWidth:r.width,search:s.getBoundingClientRect().toJSON()}});
   assert.ok(geometry.scrollWidth<=width,JSON.stringify(geometry));assert.ok(geometry.dashboardTop<(width<600?280:190),JSON.stringify(geometry));
   result.geometries.push(geometry);await page.screenshot({path:`${dir}/launch-${width}.png`,fullPage:true});
 }
 await page.setViewportSize({width:1440,height:1000});
 await page.getByRole("button",{name:"Settings & account",exact:true}).click();
 await page.getByRole("button",{name:"Save campaign",exact:true}).waitFor();
 await page.getByRole("button",{name:"Refresh this campaign from a constituent file",exact:true}).waitFor();
 await page.getByRole("button",{name:"Download enriched file",exact:true}).waitFor();
 await page.getByRole("button",{name:"Sign out",exact:true}).waitFor();
 await page.screenshot({path:dir+"/settings-1440.png",fullPage:true});
 await page.setViewportSize({width:390,height:1000});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"expanded settings mobile overflow");
 await page.screenshot({path:dir+"/settings-390.png",fullPage:true});
 await page.getByRole("button",{name:"Close settings",exact:true}).click();
 await page.getByRole("button",{name:"Complete campaign setup",exact:true}).click();
 await page.getByRole("button",{name:"Hide setup",exact:true}).waitFor();
 await page.getByRole("button",{name:"Hide setup",exact:true}).click();
 await page.getByLabel("Search all donors",{exact:true}).waitFor();
 result.checks=["settings collapsed by default","actual settings account/save/refresh/download controls reachable","direct setup toggle retains onboarding","1440/1024/390 dashboard first and no overflow","390 expanded settings no overflow"];
 assert.deepEqual(errors,[]);fs.writeFileSync(dir+"/result.json",JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{if(browser)await browser.close();if(proxy)proxy.close();app.kill()});
