// Actual shared CAT + actual JAG CRM selection owner. Every IO is fictional.
// Never point this local fixture at a hosted employee dashboard.
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
const load=Module._load;Module._load=function(n,p,i){if(n==="server-only")return {};return load.call(this,n.startsWith("@/")?path.join(process.cwd(),n.slice(2)):n,p,i)};
const root=process.cwd(),dir=process.env.CAT_CONFIRM_QA_DIR;if(!dir)throw Error("Set CAT_CONFIRM_QA_DIR to this run's private scratch path");
const modules=process.env.CAT_QA_MODULES||"/tmp/cat-ui/node_modules";
const {build}=require(path.join(modules,"esbuild")),{chromium}=require(path.join(modules,"playwright"));
const {parseAssistantRequest}=require("../lib/dashboard-cat/protocol.ts");
const {amendCarriedPlan,reviewCarriedPlan}=require("../lib/dashboard-cat/followup.ts");
const {signCatIntent,verifyCatIntent,newCatNonce}=require("../lib/dashboard-cat/followup.server.ts");
process.env.PORTAL_WRITE_SECRET="ZZTEST-local-render-only-not-a-credential";
fs.mkdirSync(dir,{recursive:true});
const period={operation:"periodGiving",scope:"all",period:{basis:"calendar",year:2025},threshold:{op:"gt",amount:"1000.00"},output:"count",groups:[],sort:[{field:"name",direction:"asc"}],offset:0,limit:25};
const nonce=newCatNonce(),binding=id=>({client:"jag",recordId:id,proof:"a".repeat(64),nonce});
fs.writeFileSync(`${dir}/entry.tsx`,`
import React from "${root}/node_modules/react";
import {createRoot} from "${root}/node_modules/react-dom/client";
import {CrmProvider,PeopleTable} from "${root}/components/jag-data-crm";
import {DashboardCat} from "${root}/components/dashboard-cat";
const rows=[730,731].map(cptid=>({cptid,name:"ZZTEST Prospect "+cptid,lifetime:0,gifts:0,largest:0,last:"",years:0,band:"",capMin:0,solicitor:"",solicitor2:""}));
createRoot(document.getElementById("root")!).render(<CrmProvider><main><h1>SYNTHETIC CAT CONFIRMATION REVIEW</h1><PeopleTable rows={rows}/><DashboardCat client="jag"/></main></CrmProvider>);
`);
(async()=>{
 await build({entryPoints:[`${dir}/entry.tsx`],bundle:true,outfile:`${dir}/app.js`,jsx:"automatic",nodePaths:[`${root}/node_modules`],tsconfig:path.join(root,"tsconfig.json")});
 require("node:child_process").execFileSync(path.join(root,"node_modules/.bin/tailwindcss"),["-i","app/globals.css","-o",`${dir}/app.css`,"--content","components/dashboard-cat.tsx,components/jag-data-crm.tsx"],{stdio:"pipe"});
 const server=http.createServer((req,res)=>{
  const f=req.url.split("?")[0];
  if(f==="/app.js"||f==="/app.css"){res.setHeader("content-type",f.endsWith(".js")?"text/javascript":"text/css");return res.end(fs.readFileSync(dir+f));}
  if((f.startsWith("/fonts/")||f==="/brand/cat-approved.png")&&!f.includes("..")&&fs.existsSync("public"+f)){res.setHeader("content-type",f.endsWith(".png")?"image/png":"font/woff2");return res.end(fs.readFileSync("public"+f));}
  res.setHeader("content-type","text/html");res.end('<html><head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
 });
 await new Promise(r=>server.listen(4323,"127.0.0.1",r));
 const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
 const seen=[],errors=[];let compound=false,oversized=false;
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(()=>{
  const original=window.fetch;
  window.fetch=async(...args)=>{
   const r=await original(...args),url=args[0] instanceof Request?args[0].url:String(args[0]);
   if(url.includes("-data-assistant")&&window.__catHoldJSON){
    window.__catHoldJSON=false;const json=r.json.bind(r);
    r.json=async()=>{const body=await json();window.__catJSONPending=true;await new Promise(resolve=>{window.__catReleaseJSON=()=>{window.__catJSONPending=false;resolve();};});return body;};
   }
   return r;
  };
 });
 const generation="11111111-1111-4111-8111-111111111111";
 const rows=[730,731].map(cptid=>({cptid,name:`ZZTEST Prospect ${cptid}`,lifetime:0,gifts:0,largest:0,last:"",years:0,band:"",capMin:0,solicitor:"",solicitor2:""}));
 await page.route("**/api/**",async route=>{
  const u=new URL(route.request().url());
  if(u.pathname==="/api/jag-data-assistant"){
   const body=route.request().postDataJSON();assert.ok(parseAssistantRequest(body),"actual protocol accepts component's exact HTTP body");seen.push(body);
   const b=binding(body.recordId);let out;
   if(!body.action&&body.messages.at(-1).content==="Draft from our case for support"){
    out={answer:"ZZTEST case-based invitation draft with [Recipient] placeholder.",limited:false,contextToken:null,sources:[{title:"ZZTEST Case Summary FINAL",version:"2026-06-07 source version",checkedAt:"2026-11-30T03:00:00.000Z",status:"final_labeled"}]};
   } else if(body.action==="confirm"){
    assert.deepEqual(Object.keys(body).sort(),body.recordId?["action","proposalToken","recordId"]:["action","proposalToken"]);
    const p=verifyCatIntent(body.proposalToken,"read-proposal",b);assert.ok(p);assert.equal(p.threshold.op,"gte");
    out={answer:"ZZTEST fresh confirmed inclusive result.",limited:false,contextToken:signCatIntent("intent-context",p,b).token};
   } else if(body.contextToken){
    const p=verifyCatIntent(body.contextToken,"intent-context",b);assert.ok(p);
    const amended=amendCarriedPlan(p,body.messages.at(-1).content);assert.ok(amended.plan);
    const signed=signCatIntent("read-proposal",amended.plan,b);
    out={answer:"ZZTEST review before reading data.",limited:false,contextToken:body.contextToken,proposal:{...signed,review:reviewCarriedPlan("jag",amended.plan,body.recordId)}};
   } else {
    const p=compound?{...period,groups:[{mode:"and",filters:[{field:"capacityMin",op:"gte",value:500000},{field:"status",op:"eq",value:"Active"}]},{mode:"or",filters:[{field:"solicitor",op:"eq",value:"ZZTEST Lead"},{field:"solicitor2",op:"eq",value:"ZZTEST Lead"}]}]}:period;
    out={answer:"ZZTEST initial verified query result.",limited:false,contextToken:oversized?null:signCatIntent("intent-context",p,b).token,...(oversized?{carryUnavailable:true}:{})};
   }
   return route.fulfill({contentType:"application/json",body:JSON.stringify(out)});
  }
  assert.equal(route.request().method(),"GET","fictional CRM refuses every data write");
  if(u.pathname==="/api/dashboard-ready")return route.fulfill({contentType:"application/json",body:JSON.stringify({generation,index:rows,tracking:{prospects:{},activity:[],pirs:{}},state:{configured:true,dashboardGeneration:generation,gifts:[],prospects:[],updates:[],batches:[]}})});
  if(u.pathname==="/api/jag-data-records")return route.fulfill({status:404,contentType:"application/json",body:"{}"});
  return route.fulfill({contentType:"application/json",body:"{}"});
 });
 const box=()=>page.getByRole("textbox",{name:"Your question for CAT"});
 const open=async()=>{await page.keyboard.press("Alt+Shift+E");await box().waitFor();};
 const ask=async text=>{await box().fill(text);await page.getByRole("button",{name:"Ask CAT",exact:true}).last().click();};
 const base=async()=>{await ask("How many donors gave more than $1k last year?");await page.getByText("ZZTEST initial verified query result.",{exact:true}).last().waitFor();await page.getByText(/Follow-up: change one numeric/).waitFor();};
 const propose=async(text="At least $1,000 instead, and who are they?")=>{await ask(text);await page.getByRole("heading",{name:"Confirm your read-only query"}).waitFor();};
 const gate=async()=>{await page.evaluate(()=>{window.__catHoldJSON=true;});await page.getByRole("button",{name:"Confirm",exact:true}).click();await page.waitForFunction(()=>window.__catJSONPending===true);};
 const release=async()=>{await page.evaluate(()=>window.__catReleaseJSON());};
 const noCard=async()=>assert.equal(await page.getByRole("heading",{name:"Confirm your read-only query"}).count(),0);
 try{
  if(process.env.CAT_DOCUMENT_ONLY==="1"){
   await page.goto("http://127.0.0.1:4323/");await open();await ask("Draft from our case for support");
   await page.getByText("ZZTEST case-based invitation draft with [Recipient] placeholder.",{exact:true}).waitFor();
   assert.equal(await page.getByRole("complementary",{name:"Document sources"}).count(),0);
   assert.doesNotMatch(await page.getByRole("dialog").innerText(),/ZZTEST Case Summary FINAL|2026-06-07 source version|checked 2026/);
   await page.screenshot({path:`${dir}/document-desktop.png`});
   await page.setViewportSize({width:390,height:844});await page.screenshot({path:`${dir}/document-mobile.png`});
   await ask("How do you train board members?");await page.getByText("ZZTEST initial verified query result.",{exact:true}).waitFor();
   assert.equal(seen.length,2);assert.ok(seen[1].messages.some(m=>m.role==="assistant"));assert.ok(seen[1].messages.every(m=>Object.keys(m).sort().join(",")==="content,role"));
   assert.ok(parseAssistantRequest(seen[1]));assert.ok(!JSON.stringify(seen[1]).includes("ZZTEST Case Summary FINAL"),"source provenance never sent in intent history");
   assert.deepEqual(errors,[]);
   fs.writeFileSync(`${dir}/result.json`,JSON.stringify({passed:true,actualComponent:true,actualProtocol:true,sourcedAnswerThenIndependentQuestion:true,sourceMetadataExcludedFromWire:true,pageErrors:errors},null,2));
   console.log("PASS actual CAT document UI: title/version/checked-at stay internal; sourced answer→next question exact body accepted by real protocol; no source metadata in history; desktop/mobile fictional screenshots; no writes/errors.");
   return;
  }
  await page.goto("http://127.0.0.1:4323/");await open();await base();await propose();
  assert.equal(seen.at(-1).messages.at(-1).content,"At least $1,000 instead, and who are they?");assert.ok(seen.at(-1).contextToken);
  assert.match(await page.locator("section[aria-labelledby='cat-read-review']").innerText(),/at least \$1,000.00/);
  assert.equal(await page.getByRole("heading",{name:"Confirm your read-only query"}).evaluate(e=>e===document.activeElement),true);
  await page.screenshot({path:`${dir}/desktop-review.png`});
  await page.getByRole("button",{name:"Confirm",exact:true}).click();await page.getByText("ZZTEST fresh confirmed inclusive result.",{exact:true}).waitFor();await noCard();assert.equal(seen.at(-1).action,"confirm");
  await page.getByRole("button",{name:"New question",exact:true}).click();await base();await propose();await gate();
  await page.getByRole("button",{name:"Cancel",exact:true}).click();await release();await noCard();
  assert.equal(await page.getByText("ZZTEST fresh confirmed inclusive result.",{exact:true}).count(),1,"cancelled JSON result did not append");
  await propose();await gate();await page.getByRole("button",{name:"Edit",exact:true}).click();await release();await noCard();
  assert.equal(await box().inputValue(),"At least $1,000 instead, and who are they?");assert.equal(await box().evaluate(e=>e===document.activeElement),true);
  await propose();await gate();await page.getByRole("button",{name:"New question",exact:true}).click();await release();await noCard();
  await base();assert.equal("contextToken" in seen.at(-1),false,"new question never carries old filters");
  await propose();await box().fill("yes");await page.getByRole("button",{name:"Ask CAT",exact:true}).last().click();
  await page.getByText("ZZTEST fresh confirmed inclusive result.",{exact:true}).last().waitFor();assert.equal(seen.at(-1).action,"confirm","yes executes same signed proposal, no messages/replan");
  // Complete carried compound conditions are visible with actual app styling.
  await page.getByRole("button",{name:"New question",exact:true}).click();compound=true;await base();await propose("Annual giving at least $1k instead, and who are they?");
  const full=await page.locator("section[aria-labelledby='cat-read-review']").innerText();assert.match(full,/Status equals "Active"/);assert.match(full,/ OR /);assert.match(full,/\nAND\n/);
  await page.setViewportSize({width:390,height:844});await page.getByRole("heading",{name:"Confirm your read-only query"}).scrollIntoViewIfNeeded();await page.screenshot({path:`${dir}/mobile-review.png`});
  await page.getByRole("button",{name:"Confirm",exact:true}).scrollIntoViewIfNeeded();await page.screenshot({path:`${dir}/mobile-controls.png`});
  await page.getByRole("button",{name:"Cancel",exact:true}).click();await page.getByRole("button",{name:"New question",exact:true}).click();compound=false;
  oversized=true;await ask("A complete new question with many conditions");await page.getByText(/Quick follow-ups are unavailable for this query/).waitFor();
  await page.getByRole("button",{name:"New question",exact:true}).click();oversized=false;
  await page.setViewportSize({width:1440,height:1000});
  // Actual CRM history-owner selection change fences an already-read JSON reply.
  await page.getByRole("button",{name:"Close Ask CAT"}).click();await page.getByRole("cell",{name:"ZZTEST Prospect 730",exact:true}).click();await page.waitForURL("**?rec=730");await open();await base();await propose();await gate();
  await page.getByRole("button",{name:"Close Ask CAT"}).click();await page.getByRole("button",{name:"Close",exact:true}).click();
  await page.getByRole("cell",{name:"ZZTEST Prospect 731",exact:true}).click();await page.waitForURL("**?rec=731");await open();await release();await noCard();
  assert.equal(await page.getByText("ZZTEST fresh confirmed inclusive result.",{exact:true}).count(),0);
  await base();assert.equal(seen.at(-1).recordId,731);assert.equal("contextToken" in seen.at(-1),false);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(`${dir}/result.json`,JSON.stringify({passed:true,httpBodies:seen.length,confirmBodies:seen.filter(x=>x.action==="confirm").length,actualComponent:true,actualProtocol:true,actualCrmSelectionOwner:true,lateJSONCancelEditNewQuestionScopeFenced:true,pageErrors:errors},null,2));
  console.log("PASS actual CAT controls: signed-review→Confirm exact wire; typedyes→same confirm; Edit/Cancel/New question and real CRM scope reset fence late JSON; focus/complete ANDOR review; desktop/mobile screenshots; no writes/page errors.");
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
