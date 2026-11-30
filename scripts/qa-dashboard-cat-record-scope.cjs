// Real JAG CRM provider + PeopleTable row clicks + CAT. No Next navigation shim.
// All IO is fictional/intercepted; never use this harness against a hosted dashboard.
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const modules=process.env.CAT_QA_MODULES||"/tmp/cat-ui/node_modules";
const {build}=require(path.join(modules,"esbuild")),{chromium}=require(path.join(modules,"playwright"));
const root=process.cwd(),dir="/tmp/cat-record-scope-proof";
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(`${dir}/entry.tsx`,`
import React from "${root}/node_modules/react";
import {createRoot} from "${root}/node_modules/react-dom/client";
import {CrmProvider,PeopleTable} from "${root}/components/jag-data-crm";
import {DashboardCat} from "${root}/components/dashboard-cat";
const rows=[730,731].map(cptid=>({cptid,name:"ZZTEST Prospect "+cptid,lifetime:0,gifts:0,largest:0,last:"",years:0,band:"",capMin:0,solicitor:"",solicitor2:""}));
createRoot(document.getElementById("root")!).render(<CrmProvider><main><h1>SYNTHETIC REAL CRM RECORD-SCOPE REVIEW</h1><PeopleTable rows={rows}/><DashboardCat client="jag"/></main></CrmProvider>);
`);
(async()=>{
  await build({entryPoints:[`${dir}/entry.tsx`],bundle:true,outfile:`${dir}/app.js`,jsx:"automatic",nodePaths:[`${root}/node_modules`],tsconfig:path.join(root,"tsconfig.json")});
  require("node:child_process").execFileSync(path.join(root,"node_modules/.bin/tailwindcss"),["-i","app/globals.css","-o",`${dir}/app.css`,"--content","components/dashboard-cat.tsx,components/jag-data-crm.tsx"],{stdio:"pipe"});
  const server=http.createServer((req,res)=>{
    const f=req.url.split("?")[0];
    if(f==="/app.js"||f==="/app.css"){res.setHeader("content-type",f.endsWith(".js")?"text/javascript":"text/css");return res.end(fs.readFileSync(dir+f));}
    if(f==="/brand/cat-approved.png"){res.setHeader("content-type","image/png");return res.end(fs.readFileSync("public/brand/cat-approved.png"));}
    res.setHeader("content-type","text/html");res.end('<html><head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
  });
  await new Promise(r=>server.listen(4322,"127.0.0.1",r));
  const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
  const seen=[],errors=[];let mode="normal",pending;
  page.on("pageerror",e=>errors.push(e.message));
  const generation="11111111-1111-4111-8111-111111111111";
  const rows=[730,731].map(cptid=>({cptid,name:`ZZTEST Prospect ${cptid}`,lifetime:0,gifts:0,largest:0,last:"",years:0,band:"",capMin:0,solicitor:"",solicitor2:""}));
  await page.route("**/api/**",async route=>{
    const u=new URL(route.request().url());
    if(u.pathname==="/api/jag-data-assistant"){
      const body=route.request().postDataJSON();seen.push(body);
      if(mode==="delayed"){pending=route;return;}
      return route.fulfill({contentType:"application/json",body:JSON.stringify({answer:`Fictional saved-note context for ${body.recordId??"campaign"}.`,limited:false})});
    }
    assert.equal(route.request().method(),"GET","CRM fixture refuses every non-assistant write");
    if(u.pathname==="/api/dashboard-ready")return route.fulfill({contentType:"application/json",body:JSON.stringify({generation,index:rows,tracking:{prospects:{},activity:[],pirs:{}},state:{configured:true,dashboardGeneration:generation,gifts:[],prospects:[],updates:[],batches:[]}})});
    // A read-only missing-record modal still uses the actual CRM selection/Close owner.
    if(u.pathname==="/api/jag-data-records")return route.fulfill({status:404,contentType:"application/json",body:"{}"});
    return route.fulfill({contentType:"application/json",body:"{}"});
  });
  const openCat=async()=>{await page.keyboard.press("Alt+Shift+E");await page.getByRole("textbox",{name:"Your question for CAT"}).waitFor();};
  const ask=async text=>{await page.getByRole("textbox",{name:"Your question for CAT"}).fill(text);await page.getByRole("button",{name:"Ask CAT",exact:true}).last().click();};
  try{
    await page.goto("http://127.0.0.1:4322/");
    await page.getByRole("cell",{name:"ZZTEST Prospect 730",exact:true}).click();
    await page.waitForURL("**?rec=730");await page.getByRole("heading",{name:"Record not found",exact:true}).waitFor();
    await openCat();await page.getByText(/selected prospect \(CPTID 730\)/).waitFor();
    await ask("Summarize saved notes for this prospect");
    await page.getByText("Fictional saved-note context for 730.",{exact:true}).waitFor();assert.equal(seen.at(-1).recordId,730);
    await page.screenshot({path:`${dir}/actual-crm-selected.png`});
    console.log("PASS actual JAG PeopleTable click → CrmProvider useUrlId/replaceState → CAT sees CPTID730 and POST includes recordId730, no explicit CPTID question and no router/popstate shim");
    mode="delayed";const delayedRequest=page.waitForRequest(r=>r.url().includes("/api/jag-data-assistant"));await ask("Old record question");await delayedRequest;
    await page.getByRole("status").waitFor();
    // Close both actual product panels, then select a different actual table row.
    await page.getByRole("button",{name:"Close Ask CAT"}).click();await page.getByRole("button",{name:"Close",exact:true}).click();
    await page.getByRole("cell",{name:"ZZTEST Prospect 731",exact:true}).click();await page.waitForURL("**?rec=731");
    await openCat();await page.getByText(/selected prospect \(CPTID 731\)/).waitFor();
    assert.equal(await page.getByText("Old record question",{exact:true}).count(),0);
    assert.equal(await page.getByText("Fictional saved-note context for 730.",{exact:true}).count(),0);
    if(pending)await pending.fulfill({contentType:"application/json",body:JSON.stringify({answer:"STALE RECORD730 ANSWER",limited:false})}).catch(()=>{});
    mode="normal";await ask("Summarize saved notes for this prospect");await page.getByText("Fictional saved-note context for 731.",{exact:true}).waitFor();
    assert.equal(seen.at(-1).recordId,731);assert.equal(await page.getByText("STALE RECORD730 ANSWER",{exact:true}).count(),0);
    await page.getByRole("button",{name:"Close Ask CAT"}).click();await page.getByRole("button",{name:"Close",exact:true}).click();
    assert.equal(new URL(page.url()).searchParams.has("rec"),false);
    await openCat();await page.getByText(/Open a prospect record for questions/).waitFor();
    await ask("How should we recruit a chair?");await page.getByText("Fictional saved-note context for campaign.",{exact:true}).waitFor();assert.equal("recordId" in seen.at(-1),false);
    await page.goto("http://127.0.0.1:4322/?rec=730");await page.getByRole("heading",{name:"Record not found",exact:true}).waitFor();await openCat();await page.getByText(/selected prospect \(CPTID 730\)/).waitFor();
    assert.deepEqual(errors,[]);
    fs.writeFileSync(`${dir}/result.json`,JSON.stringify({passed:true,recordIds:seen.map(b=>b.recordId??null),pageErrors:errors,actualCrmProvider:true,actualPeopleTable:true,nextNavigationShim:false},null,2));
    console.log("PASS actual CRM close/switch clears CAT and old response, next POST follows731, close removes recordId, direct-link hydration follows730; no writes/page errors");
  }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
