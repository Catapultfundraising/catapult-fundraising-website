// Offline production-component proof. Fictional source/answer data only; no provider calls.
// CAT_CLEAN_QA_DIR is private run scratch; CAT_QA_MODULES contains Playwright/esbuild.
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const root=process.cwd(),dir=process.env.CAT_CLEAN_QA_DIR,modules=process.env.CAT_QA_MODULES;
if(!dir||!modules)throw Error("Set CAT_CLEAN_QA_DIR and CAT_QA_MODULES to run-specific scratch/tools paths.");
const {build}=require(path.join(modules,"esbuild")),{chromium}=require(path.join(modules,"playwright"));
const before=process.env.CAT_CLEAN_BEFORE==="1",component=process.env.CAT_CLEAN_COMPONENT||path.join(root,"components/dashboard-cat.tsx");
const clients=before?["jag"]:["jag","csnf","pvas","wcbhc","baq","imas"];
const draftQuestion="Draft me an email of introduction to send to top prospects. I want to set up a meeting with them";
const substantive="The proposed ZZTEST program has an estimated goal of $2 million, conditional on approval. The available excerpts do not establish approval or exhaustive program coverage.";
const provenance=[{title:"ZZTEST private document",version:"ZZTEST internal version",checkedAt:"2026-11-30T03:00:00.000Z",status:"working"}];
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(`${dir}/entry.tsx`,`
import React from "${root}/node_modules/react";
import {createRoot} from "${root}/node_modules/react-dom/client";
import {DashboardCat} from "${component}";
const client=new URLSearchParams(location.search).get("client")||"jag";
createRoot(document.getElementById("root")!).render(<main><h1>SYNTHETIC LOCAL REVIEW · NO CLIENT DATA</h1><DashboardCat client={client as any}/></main>);
`);
(async()=>{
 await build({entryPoints:[`${dir}/entry.tsx`],bundle:true,outfile:`${dir}/app.js`,jsx:"automatic",nodePaths:[`${root}/node_modules`],tsconfig:path.join(root,"tsconfig.json")});
 require("node:child_process").execFileSync(path.join(root,"node_modules/.bin/tailwindcss"),["-i","app/globals.css","-o",`${dir}/app.css`,"--content",`${component},${dir}/entry.tsx`],{stdio:"pipe"});
 const server=http.createServer((req,res)=>{
  const f=req.url.split("?")[0];
  if(f==="/app.js"||f==="/app.css"){res.setHeader("content-type",f.endsWith(".js")?"text/javascript":"text/css");return res.end(fs.readFileSync(dir+f));}
  if(f==="/brand/cat-approved.png"){res.setHeader("content-type","image/png");return res.end(fs.readFileSync("public"+f));}
  res.setHeader("content-type","text/html");res.end('<html><head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
 });
 await new Promise(r=>server.listen(4324,"127.0.0.1",r));
 const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:2});
 const seen=[],errors=[];let reply;
 page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/api/*-data-assistant",async route=>{
  const body=route.request().postDataJSON();seen.push(body);
  assert.ok(body.messages.every(m=>Object.keys(m).sort().join(",")==="content,role"));
  assert.doesNotMatch(JSON.stringify(body),/ZZTEST private document|ZZTEST internal version|checkedAt/,"provenance stays out of intent history");
  return route.fulfill({status:reply.denied?401:200,contentType:"application/json",body:JSON.stringify(reply)});
 });
 const ask=async text=>{await page.getByRole("textbox",{name:"Your question for CAT"}).fill(text);await page.getByRole("button",{name:"Ask CAT",exact:true}).last().click();};
 const log=()=>page.getByRole("log",{name:"Conversation with CAT"});
 const clean=async()=>{
  assert.equal(await page.getByRole("complementary",{name:"Document sources"}).count(),0);
  assert.doesNotMatch(await page.getByRole("dialog").innerText(),/Source snapshot|ZZTEST private document|ZZTEST internal version|checked 20|not a live source|Draft for staff factual review|Sources and their check dates|Check important advice|CAT could not complete a verified response|CAT derives its answers/);
 };
 try{
  for(const client of clients){
   reply=JSON.parse(fs.readFileSync(path.join(process.env.CAT_CLEAN_RESPONSES,client+".json"),"utf8"));
   await page.goto(`http://127.0.0.1:4324/?client=${client}`);
   await page.getByRole("button",{name:"Ask CAT",exact:true}).click();await ask(draftQuestion);
   await log().getByText("Dear [Recipient], please meet to discuss the ZZTEST community program described in the case.",{exact:true}).waitFor();
   if(before){
    await page.getByRole("complementary",{name:"Document sources"}).waitFor();
    await page.getByRole("dialog").screenshot({path:`${dir}/desktop.png`});break;
   }
   await clean();
   if(client==="jag")await page.getByRole("dialog").screenshot({path:`${dir}/desktop.png`});
   for(const kind of ["document Q&A","knowledge","current data","limited refusal","insufficient evidence"]){
    const answer=kind==="limited refusal"?"ZZTEST: the source check has expired. A fresh check is required before I can use it.":kind==="insufficient evidence"?"I could not ground that request.\n\n- Necessary program approval is not established.":substantive;
    reply={answer,limited:kind==="limited refusal",sources:provenance};
    await ask("ZZTEST "+kind);await log().getByText(answer.split("\n\n")[0],{exact:true}).last().waitFor();
    await clean();assert.ok((await log().innerText()).includes(answer.split("\n\n")[0]),"material qualification/refusal remains intact");
   }
   console.log(`PASS ${client}: draft, document Q&A, knowledge, current data, limited refusal, insufficient evidence; no visible provenance or generic disclaimer; material uncertainty retained.`);
  }
  if(!before){
   await page.setViewportSize({width:390,height:844});await page.goto("http://127.0.0.1:4324/?client=imas");
   reply={answer:substantive,limited:false,sources:provenance};
   await page.getByRole("button",{name:"Ask CAT",exact:true}).click();await ask("Describe the proposed program");
   await log().getByText(substantive,{exact:true}).waitFor();await clean();
   assert.ok(await page.getByRole("dialog").evaluate(e=>e.getBoundingClientRect().width<=innerWidth));
   await page.getByRole("dialog").screenshot({path:`${dir}/mobile.png`});
   reply={answer:"Invalid metadata must not render",sources:[{title:"invalid"}]};
   await ask("Check invalid metadata");await page.getByRole("alert").waitFor();assert.doesNotMatch(await log().innerText(),/Invalid metadata must not render/);
   reply={denied:true};await ask("Denied question");await page.getByText("Your dashboard session needs attention.",{exact:true}).waitFor();
   assert.equal(await log().count(),0,"denial clears conversation");
  }
  assert.deepEqual(errors,[]);
  fs.writeFileSync(`${dir}/result.json`,JSON.stringify({passed:true,before,actualComponent:true,fictionalResponses:true,allClients:clients,httpBodies:seen.length,pageErrors:errors},null,2));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
