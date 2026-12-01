// OFFLINE synthetic files only. Actual shared component and gateway; no SQL or hosted writes.
const fs = require("node:fs"), path = require("node:path"), os = require("node:os"), http = require("node:http");
const assert = require("node:assert/strict"), crypto = require("node:crypto"), Module = require("node:module"), ts = require("typescript");
const tools = process.env.BOUNDED_BROWSER_TOOLS;
if (!tools || !path.isAbsolute(tools)) throw Error("Set BOUNDED_BROWSER_TOOLS to isolated playwright/esbuild node_modules.");
const { chromium } = require(path.join(tools, "playwright")), esbuild = require(path.join(tools, "esbuild"));
const root = process.cwd(), temp = fs.mkdtempSync(path.join(os.tmpdir(), "upload-recovery-"));
const original = Module._load;
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (m, filename) => m._compile(ts.transpileModule(fs.readFileSync(process.env.UPLOAD_PARSER_SOURCE && filename === path.join(root,"lib/portal-v2/source-file-preview.ts") ? process.env.UPLOAD_PARSER_SOURCE : filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText, filename);
Module._load = function(name, parent, main) {
  if (name === "server-only") return {};
  if (name.startsWith("@/")) name = path.join(root, name.slice(2));
  return original.call(this, name, parent, main);
};
Object.assign(process.env, { RESEARCH_PASSWORD: "fictional-upload-password", RESEARCH_AUTH_SECRET: "fictional-upload-secret" });
const cookie = crypto.createHash("sha256").update("fictional-upload-password:fictional-upload-secret").digest("hex");
const { NextRequest } = require("next/server");
const { directFileGateway } = require("../lib/portal-v2/direct-file-gateway.server.ts");
const clients = ["jag", "csnf", "pvas", "wcbhc", "baq", "imas"];
let server, browser, backendCalls = 0, checks = 0;
const deps = { enabled: () => false, inventory: async () => null, secret: () => "", now: () => 0,
  tracking: async () => { throw Error("Must not query tracking"); },
  call: async (client, op) => {
    backendCalls++;
    assert.equal(op, "directFileCapabilities");
    return {status:200, body:{protocol:"direct-file-v1",client,status:"known",applyEnabled:false,reason:"website-integration-off",templates:[],solicitorAliases:{status:"unavailable",revision:null,entries:[]}}};
  }
};
const routes = Object.fromEntries(clients.map(c => [c, directFileGateway(c, deps)]));
const csv = "Client_ID,New Notes\n0001,Fictional follow-up\n";
const file = {name:"fictional.csv",mimeType:"text/csv",buffer:Buffer.from(csv)};
const bad = {name:"fictional.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:Buffer.from("not a ZIP")};
const {workbookParts,zipParts}=require("./fixtures/source-ooxml-test-fixture.ts");
const excelParts=workbookParts();
excelParts["customXml/item3.xml"]='<?mso-contentType?><FormTemplates xmlns="http://schemas.microsoft.com/sharepoint/v3/contenttype/forms"/>';
excelParts["xl/worksheets/sheet1.xml"]=excelParts["xl/worksheets/sheet1.xml"]
 .replace(/r="([A-D])([12])"/g,(_,c,r)=>`r="${c}${Number(r)+8}"`).replace(/<row r="([12])"/g,(_,r)=>`<row r="${Number(r)+8}"`);
const excel={name:"fictional-reception.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:zipParts(excelParts,{flags:6})};
async function check(name, run) { await run(); console.log(`ok ${++checks} - ${name}`); }
(async () => {
  const entry = path.join(temp, "entry.tsx"), bundle = path.join(temp, "bundle.js");
  fs.writeFileSync(entry, `import React,{useState} from ${JSON.stringify(path.join(root,"node_modules/react"))};
import {createRoot} from ${JSON.stringify(path.join(root,"node_modules/react-dom/client"))};
import {DirectDashboardUpload} from ${JSON.stringify(path.join(root,"components/direct-dashboard-upload.tsx"))};
function App(){const [client,setClient]=useState("jag");return <main><label>Dashboard<select aria-label="Dashboard" value={client} onChange={e=>setClient(e.target.value)}>{${JSON.stringify(clients)}.map(c=><option key={c}>{c}</option>)}</select></label><DirectDashboardUpload key={client} client={client}/></main>}createRoot(document.getElementById("root")!).render(<App/>);`);
  await esbuild.build({entryPoints:[entry],bundle:true,outfile:bundle,platform:"browser",format:"iife",jsx:"automatic",alias:{"@":root},nodePaths:[path.join(root,"node_modules")],define:{"process.env.NODE_ENV":'"production"'}});
  server = http.createServer(async (req,res) => {
    try {
      if(req.url==="/bundle.js"){res.setHeader("content-type","text/javascript");return res.end(fs.readFileSync(bundle));}
      const match = /^\/api\/(jag|csnf|pvas|wcbhc|baq|imas)-data-direct-import$/.exec(req.url);
      if(match){
        const chunks=[];for await(const c of req)chunks.push(c);
        const response=await routes[match[1]](new NextRequest(`http://localhost:${server.address().port}${req.url}`,{method:req.method,headers:req.headers,body:Buffer.concat(chunks)}));
        res.writeHead(response.status,Object.fromEntries(response.headers));return res.end(Buffer.from(await response.arrayBuffer()));
      }
      res.setHeader("content-type","text/html");res.end('<html><head><style>body{font:15px Arial;color:#10243a;background:#f8f6f1;margin:32px}main{max-width:1080px;margin:auto}section{background:white;padding:24px;border:1px solid #ddd}label{display:block;margin:12px 0}input,select,button{padding:8px;margin:4px}button:disabled{opacity:.45}button{cursor:pointer}p{line-height:1.5}</style></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>');
    }catch{res.statusCode=503;res.end('{"error":"Fixture unavailable"}');}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin=`http://localhost:${server.address().port}`;
  browser=await chromium.launch({headless:true,args:["--no-sandbox"],...(process.env.BOUNDED_BROWSER_EXECUTABLE?{executablePath:process.env.BOUNDED_BROWSER_EXECUTABLE}:{})});
  const context=await browser.newContext();
  await context.addCookies([{name:"catapult_research_auth",value:cookie,url:origin}]);
  const page=await context.newPage(), errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin);
  const section=page.getByRole("region",{name:"Direct notes and portfolio import"});
  const selected=section.getByLabel("Direct source file"),remove=section.getByRole("button",{name:"Remove file",exact:true});
  if(process.env.EXCEL_COMPAT_CAPTURE){
    await section.getByText(/OFF: no approved active template/).waitFor();
    await selected.setInputFiles(excel);
    if(process.env.UPLOAD_PARSER_SOURCE) await section.getByText(/File not accepted:/).waitFor();
    else{
      await section.getByLabel("Header row (1–100)",{exact:true}).fill("9");
      await section.getByRole("button",{name:"Inspect chosen sheet + header",exact:true}).click();
      await section.getByLabel("Map Client_ID",{exact:true}).waitFor();
    }
    await section.screenshot({path:process.env.EXCEL_COMPAT_CAPTURE});
    console.log("Captured fictional Excel compatibility; offline controls and actual gateway, no hosted import.");return;
  }
  if(process.env.UPLOAD_RECOVERY_CAPTURE){
    await section.getByText(/OFF: no approved active template/).waitFor();
    await selected.setInputFiles(bad);
    await section.getByText(/File not accepted:|File\/context unavailable/).waitFor();
    await page.screenshot({path:process.env.UPLOAD_RECOVERY_CAPTURE,fullPage:true});
    console.log("Captured synthetic rejected-file state; no hosted acceptance or SQL writes.");return;
  }
  for(const client of clients){
    await page.getByLabel("Dashboard",{exact:true}).selectOption(client);
    await section.getByText(/OFF: no approved active template/).waitFor();
    await check(`${client}: typed XLSX validation reason survives the real gateway`,async()=>{
      await selected.setInputFiles(bad);
      await section.getByText(/Unsupported XLSX ZIP container/).waitFor();
      assert.equal(await section.getByRole("button",{name:/Approve this whole-file/}).count(),0);
    });
    await check(`${client}: rejected file can be removed and the identical file reselected`,async()=>{
      await remove.click();assert.equal(await selected.inputValue(),"");
      assert.equal(await section.getByText(/Unsupported XLSX ZIP container/).count(),0);
      await selected.setInputFiles(bad);await section.getByText(/Unsupported XLSX ZIP container/).waitFor();
      await remove.click();
    });
    await check(`${client}: Excel compression/SharePoint metadata reaches explicit row9 mapping without preview or commit`,async()=>{
      await selected.setInputFiles(excel);
      await section.getByLabel("Header row (1–100)",{exact:true}).fill("9");
      await section.getByRole("button",{name:"Inspect chosen sheet + header",exact:true}).click();
      await section.getByLabel("Map Client_ID",{exact:true}).waitFor();
      assert.equal(await section.getByRole("button",{name:"Preview complete file",exact:true}).isDisabled(),true);
      assert.equal(await section.getByRole("button",{name:/Approve this whole-file/}).count(),0);
      await remove.click();assert.equal(await selected.inputValue(),"");
      assert.equal(await section.getByLabel("Map Client_ID",{exact:true}).count(),0);
    });
    await check(`${client}: valid inspection exposes mapping, clear resets it and leaves approval gates closed`,async()=>{
      await selected.setInputFiles(file);await section.getByLabel("Map Client_ID",{exact:true}).waitFor();
      assert.equal(await section.getByRole("button",{name:"Preview complete file",exact:true}).isDisabled(),true);
      await section.getByText(/approve the source template/).waitFor();
      await remove.click();assert.equal(await selected.inputValue(),"");
      assert.equal(await section.getByLabel("Map Client_ID",{exact:true}).count(),0);
      await selected.setInputFiles(file);await section.getByLabel("Map Client_ID",{exact:true}).waitFor();await remove.click();
    });
  }
  await check("Removing an in-flight inspection prevents its late response from restoring the file",async()=>{
    let release;const gate=new Promise(resolve=>release=resolve);let entered;const started=new Promise(resolve=>entered=resolve);
    await page.route("**/api/imas-data-direct-import",async route=>{
      const body=route.request().postDataJSON();
      if(body.op!=="inspect")return route.continue();
      entered();await gate;await route.fulfill({json:{format:"csv",sheets:[],headers:["Client_ID","New Notes"]}});
    });
    await selected.setInputFiles(file);await started;await remove.click();release();
    await page.unrouteAll({behavior:"wait"});
    assert.equal(await selected.inputValue(),"");assert.equal(await section.getByLabel("Map Client_ID",{exact:true}).count(),0);
  });
  await check("A reviewed preview is discarded with the file and cannot be submitted afterward",async()=>{
    await page.route("**/api/imas-data-direct-import",async route=>{
      const body=route.request().postDataJSON();
      if(body.op==="capabilities")return route.fulfill({json:{protocol:"direct-file-v1",client:"imas",status:"known",applyEnabled:true,templates:[{template:"fictional-template"}],solicitorAliases:{status:"unavailable",entries:[]}}});
      if(body.op==="preview")return route.fulfill({json:{protocol:"direct-file-v1",status:"previewed",plan:{payloadHash:"a".repeat(64),previewHash:"b".repeat(64),proof:"c".repeat(64),expiresAt:Date.now()+60000,decisions:[{ordinal:1,cptid:900001,field:"note",before:null,after:"Fictional follow-up",action:"append",reason:null,eventKey:"d".repeat(64)}]}}});
      assert.notEqual(body.op,"commit","No commit authorized by this test");
      return route.continue();
    });
    await page.reload();await page.getByLabel("Dashboard",{exact:true}).selectOption("imas");
    await selected.setInputFiles(file);await section.getByLabel("Map Client_ID",{exact:true}).waitFor();
    await section.getByLabel("Source date",{exact:true}).fill("2026-11-30");
    await section.getByLabel("Declared staff name",{exact:true}).fill("Fictional reviewer");
    await section.getByRole("button",{name:"Preview complete file",exact:true}).click();
    await section.getByRole("button",{name:/Approve this whole-file/}).waitFor();
    await remove.click();assert.equal(await section.getByRole("button",{name:/Approve this whole-file/}).count(),0);
    assert.equal(await selected.inputValue(),"");
    await page.unrouteAll({behavior:"wait"});
  });
  await check("An unreconciled request cannot be discarded with Remove file",async()=>{
    await page.evaluate(()=>localStorage.setItem("direct-import-pending:jag","a".repeat(32)));
    await page.getByLabel("Dashboard",{exact:true}).selectOption("jag");
    await section.getByText(/Original request:/).waitFor();
    assert.equal(await selected.isDisabled(),true);
    assert.equal(await remove.count(),0);
    assert.equal(await page.evaluate(()=>localStorage.getItem("direct-import-pending:jag")),"a".repeat(32));
  });
  assert.deepEqual(errors,[]);console.log(`# ${checks} offline rendered checks; backend operations were capabilities only (${backendCalls}); no SQL or commits.`);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));});
