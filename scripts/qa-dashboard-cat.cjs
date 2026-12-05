// Offline rendered proof using the production CAT component and fictional responses.
// Requires Playwright/esbuild at CAT_QA_MODULES (kept outside the repository).
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const modules=process.env.CAT_QA_MODULES||"/tmp/cat-ui/node_modules";
const {build}=require(path.join(modules,"esbuild"));
const {chromium}=require(path.join(modules,"playwright"));
const root=process.cwd(),dir="/tmp/cat-ui-proof";
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(`${dir}/navigation.ts`,`
import {useSyncExternalStore} from "${root}/node_modules/react";
export function useSearchParams(){const q=useSyncExternalStore(cb=>{addEventListener("popstate",cb);return()=>removeEventListener("popstate",cb)},()=>location.search,()=>"");return new URLSearchParams(q);}
`);
fs.writeFileSync(`${dir}/entry.tsx`,`
import React from "${root}/node_modules/react";
import {createRoot} from "${root}/node_modules/react-dom/client";
import {DashboardCat} from "${root}/components/dashboard-cat";
const p=new URLSearchParams(location.search),client=p.get("client")||"jag";
createRoot(document.getElementById("root")!).render(<main className="min-h-screen bg-[rgb(var(--paper))]">
<header className="bg-[rgb(var(--navy))] px-6 py-8 text-white"><p className="text-xs uppercase tracking-wider">SYNTHETIC LOCAL REVIEW · NO CLIENT DATA</p><h1 className="mt-2 text-3xl">{client.toUpperCase()} campaign dashboard</h1><p className="mt-2 text-sm">Fictional campaign · Saved read-only assistant preview</p></header>
<nav className="border-b bg-white px-6 py-4">Overview　Gift Chart + GC2P　Campaign Prospects　Portfolio　Reports</nav>
<section className="mx-auto max-w-7xl space-y-6 p-8"><h2 className="text-2xl">Campaign overview</h2><div className="grid grid-cols-3 gap-4">{["Commitments are not cash","Current saved facts","Read-only assistance"].map(t=><div className="rounded-md border bg-white p-5" key={t}>{t}</div>)}</div><p>Open CAT to ask about this campaign or fundraising guidance. These fixtures are not stored anywhere.</p></section>
{p.get("before")!=="1"&&<DashboardCat client={client as any}/>}</main>);
`);
(async()=>{
  await build({entryPoints:[`${dir}/entry.tsx`],bundle:true,outfile:`${dir}/app.js`,jsx:"automatic",nodePaths:[`${root}/node_modules`],plugins:[{name:"next-navigation",setup(b){b.onResolve({filter:/^next\/navigation$/},()=>({path:`${dir}/navigation.ts`}));}}]});
  require("node:child_process").execFileSync(path.join(root,"node_modules/.bin/tailwindcss"),["-i","app/globals.css","-o",`${dir}/app.css`,"--content",`components/dashboard-cat.tsx,${dir}/entry.tsx`],{stdio:"pipe"});
  const server=http.createServer((req,res)=>{
    const f=req.url.split("?")[0];res.setHeader("content-type",f==="/app.js"?"text/javascript":f==="/app.css"?"text/css":"text/html");
    if(f==="/brand/cat-approved.png"){res.setHeader("content-type","image/png");return res.end(fs.readFileSync("public/brand/cat-approved.png"));}
    if(f==="/app.js"||f==="/app.css")return res.end(fs.readFileSync(dir+f));
    res.end('<html><head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
  });
  await new Promise(r=>server.listen(4321,"127.0.0.1",r));
  const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
  let mode="normal",pending=[];
  await page.route("**/api/*-data-assistant",async route=>{
    const body=route.request().postDataJSON();
    if(mode==="delayed"){pending.push(route);return;}
    await route.fulfill({status:mode==="denied"?401:200,contentType:"application/json",body:JSON.stringify(mode==="denied"?{error:"Denied"}:{answer:`Fictional ${new URL(route.request().url()).pathname.split("/")[2].split("-")[0].toUpperCase()} answer. Saved progress is distinct from cash received. No records were changed.`,limited:false})});
    assert.ok(body.messages.length<=10);
  });
  try {
    await page.goto("http://127.0.0.1:4321/?before=1");await page.getByText("Campaign overview",{exact:true}).waitFor();await page.screenshot({path:`${dir}/before.png`});
    for(const client of ["jag","csnf","pvas","wcbhc","baq","imas"]){
      await page.goto(`http://127.0.0.1:4321/?client=${client}`);
      const launcher=page.getByRole("button",{name:"Ask CAT",exact:true});await launcher.click();
      await page.getByRole("textbox",{name:"Your question for CAT"}).fill("What is our campaign progress?");
      await page.getByRole("button",{name:"Ask CAT",exact:true}).last().click();
      await page.getByText(`Fictional ${client.toUpperCase()} answer. Saved progress is distinct from cash received. No records were changed.`,{exact:true}).waitFor();
      assert.equal(await page.getByRole("dialog").count(),1);
      if(client==="jag")await page.screenshot({path:`${dir}/after-desktop.png`});
      await page.getByRole("button",{name:"Close Ask CAT"}).click();
      await launcher.click();await page.getByText(`Fictional ${client.toUpperCase()} answer. Saved progress is distinct from cash received. No records were changed.`,{exact:true}).waitFor();
      await page.keyboard.press("Escape");await launcher.waitFor();assert.equal(await launcher.evaluate(e=>e===document.activeElement),true);
      console.log(`PASS rendered ${client}: launcher, drawer, ask, close/reopen persistence, Escape/focus return; exactly one panel`);
    }
    await page.goto("http://127.0.0.1:4321/?client=jag");
    await page.getByRole("button",{name:"Ask CAT",exact:true}).click();mode="delayed";
    await page.getByRole("textbox",{name:"Your question for CAT"}).fill("Old question");await page.getByRole("button",{name:"Ask CAT",exact:true}).last().click();
    await page.getByRole("button",{name:"Clear chat"}).waitFor();await page.getByRole("button",{name:"Clear chat"}).click();
    assert.equal(await page.getByText("Old question",{exact:true}).count(),0);
    for(const r of pending.splice(0))await r.fulfill({contentType:"application/json",body:JSON.stringify({answer:"STALE PRIVATE FIXTURE",limited:false})}).catch(()=>{});
    assert.equal(await page.getByText("STALE PRIVATE FIXTURE",{exact:true}).count(),0);
    await page.getByRole("textbox",{name:"Your question for CAT"}).fill("Old record question");await page.getByRole("button",{name:"Ask CAT",exact:true}).last().click();
    await page.getByRole("status").waitFor();
    await page.evaluate(()=>{history.pushState({},"","?client=jag&rec=8");dispatchEvent(new PopStateEvent("popstate"));});
    await page.getByRole("dialog").waitFor({state:"detached"});
    await page.getByRole("button",{name:"Ask CAT",exact:true}).click();
    await page.getByText(/selected prospect \(CPTID 8\)/).waitFor();
    assert.equal(await page.getByText("Old record question",{exact:true}).count(),0);
    assert.equal(await page.getByRole("dialog").count(),1);
    for(const r of pending.splice(0))await r.fulfill({contentType:"application/json",body:JSON.stringify({answer:"STALE PRIVATE FIXTURE",limited:false})}).catch(()=>{});
    mode="denied";
    await page.getByRole("textbox",{name:"Your question for CAT"}).fill("Denied question");await page.getByRole("button",{name:"Ask CAT",exact:true}).last().click();
    await page.getByText("Your dashboard session needs attention.",{exact:true}).waitFor();assert.equal(await page.getByText("Denied question",{exact:true}).count(),0);
    mode="normal";await page.setViewportSize({width:390,height:844});await page.goto("http://127.0.0.1:4321/?client=imas");await page.getByRole("button",{name:"Ask CAT",exact:true}).click();await page.screenshot({path:`${dir}/after-mobile.png`});
    assert.ok(await page.getByRole("dialog").evaluate(e=>e.getBoundingClientRect().width<=innerWidth));
    console.log("PASS clear/record-scope abort guards, denial clears/latches, mobile panel fits; screenshots synthetic only.");
  }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1});
