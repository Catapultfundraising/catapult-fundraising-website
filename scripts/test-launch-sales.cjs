// Focused offline actual-owner tests. DOM test dependency is intentionally external:
// npm install --prefix /workspace/launch-sales-test-tools jsdom@26
// NODE_PATH=/workspace/launch-sales-test-tools/node_modules node scripts/test-launch-sales.cjs
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), Module = require("node:module"), ts = require("typescript");
const load = Module._load, base = process.cwd();
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, "utf8"), {
  fileName: f, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, f);
Module._load = function(n,p,main) { if (n.startsWith("@/")) n=path.join(base,n.slice(2)); return load.call(this,n,p,main); };
const catalog = require("../lib/campaign-platform/sales-catalog.ts");
const { LAUNCH_OFFER: offer, parseLaunchSelection: parse, serializeLaunchSelection: serialize, reviewLaunchSelection: review, shouldShowLaunchSales: show } = catalog;
const entry = { auth: "signedOut", hasSavedCampaign: false, hasInvitation: false, previewStarted: false };
assert.equal(offer.setup,4999); assert.deepEqual(offer.monthly,{standard:1299,hosted:1499});
for (const plan of ["standard","hosted"]) for (const training of ["none","remote","inPerson"]) {
  const selection={plan,training}, result=review(selection);
  assert.deepEqual(parse(serialize(selection)),selection);
  assert.equal(result.oneTimeSubtotal,4999+({none:0,remote:1299,inPerson:3000})[training]);
  assert.equal(result.monthly,plan==="hosted"?1499:1299);
  assert.equal(result.travelAdditional,training==="inPerson");
}
for (const raw of [null,"x","[]","null","x".repeat(257),
  '{"version":"old","plan":"standard","training":"none"}',
  '{"version":"2026-12-02","plan":"free","training":"none"}',
  '{"version":"2026-12-02","plan":"standard","training":"repeat"}',
  '{"version":"2026-12-02","plan":"standard","training":"none","paid":true}',
  '{"version":"2026-12-02","plan":"standard","training":"none","amount":1}']) assert.equal(parse(raw),null);
assert.throws(()=>review({plan:"free",training:"none"}));
assert.equal(show(entry),true,"a fresh visitor, including an automatic demo fallback, must see sales");
for (const change of [{auth:"loading"},{auth:"signedIn"},{hasSavedCampaign:true},{hasInvitation:true},{previewStarted:true}, {hasSavedCampaign:undefined}]) assert.equal(show({...entry,...change}),false);
console.log("PASS canonical catalog, six selection totals, exact bounded drafts, stale/hostile rejection and fail-closed entry guard.");

const {JSDOM}=require("jsdom"), React=require("react"), {act}=React;
const dom=new JSDOM('<div id="root"></div>',{url:"https://fictional.invalid"});
global.window=dom.window; global.document=dom.window.document;
global.sessionStorage=dom.window.sessionStorage; global.IS_REACT_ACT_ENVIRONMENT=true;
const {createRoot}=require("react-dom/client"), {CampaignLaunchSales}=require("../components/campaign-launch-sales.tsx");
const root=createRoot(document.getElementById("root"));
let preview=0,signin=0,network=0;
global.fetch=()=>{network++;throw new Error("Network forbidden");};
const props={entry,onStartPreview:()=>preview++,onSignIn:()=>signin++};
const render=async(p=props)=>act(async()=>root.render(React.createElement(CampaignLaunchSales,p)));
const text=()=>document.body.textContent;
const button=(label)=>[...document.querySelectorAll("button")].find(b=>b.textContent.includes(label));
const click=async(el)=>{assert.ok(el);await act(async()=>el.click());};
(async()=>{
  await render();
  assert.match(text(),/Turn your campaign plan/);
  assert.match(text(),/\$4,999/);assert.match(text(),/\$1,299/);
  assert.equal(document.querySelectorAll('input:not([type="radio"])').length,0,"no card/account fields in sales");
  assert.equal(document.querySelectorAll("a,form").length,0,"no external link or submit escape");
  const checkout=button("Continue to secure test checkout");
  assert.equal(checkout.disabled,true);
  await click(checkout); assert.equal(network,0);
  await click(document.querySelector('input[value="hosted"]'));
  await click(document.querySelector('input[value="remote"]'));
  assert.match(text(),/\$6,298/);assert.match(text(),/\$1,499 \/ month/);
  assert.match(text(),/Making the Ask and What to Say When/);
  await click(button("Save draft selection"));
  assert.deepEqual(JSON.parse(sessionStorage.getItem(catalog.LAUNCH_SELECTION_KEY)),{version:offer.version,plan:"hosted",training:"remote"});
  await click(button("Review checkout availability"));
  assert.match(text(),/Selection reviewed only/);assert.equal(checkout.disabled,true);
  await click(document.querySelector('input[value="inPerson"]'));
  assert.match(text(),/\$7,999/);assert.match(text(),/Travel expenses are additional and not included/);
  assert.ok(!text().includes("Selection reviewed only"),"changing selection invalidates the review");
  await click(button("Explore the preview"));await click(button("Sign in / return"));
  assert.equal(preview,1);assert.equal(signin,1);
  await render({...props,entry:{...entry,auth:"signedIn"}});assert.equal(text(),"");
  await render();assert.equal(document.querySelector('input[value="remote"]').checked,true,"explicit saved draft restores, not unsaved change");
  for(const change of [{auth:"loading"},{hasSavedCampaign:true},{hasInvitation:true},{previewStarted:true}]) {
    await render({...props,entry:{...entry,...change}});assert.equal(text(),"");
  }
  await render({...props,entry});assert.match(text(),/Turn your campaign plan/);
  assert.match(text(),/No credits are shared/);assert.match(text(),/No repeat screening/);
  assert.match(text(),/info@catapultfr.com/);assert.equal(network,0);
  await act(async()=>root.unmount());
  // Storage-denied browsers must remain usable, with no false save claim.
  Object.defineProperty(global,"sessionStorage",{configurable:true,value:{getItem(){throw Error("denied");},setItem(){throw Error("denied");}}});
  const second=createRoot(document.getElementById("root"));
  await act(async()=>second.render(React.createElement(CampaignLaunchSales,props)));
  await click(button("Save draft selection"));assert.match(text(),/could not save the draft/);
  await act(async()=>second.unmount());
  console.log("PASS actual React DOM: package/training changes, correct review subtotals, draft save/restore/storage failure, review invalidation, callbacks, signed-in/loading/recovery/invitation bypass, no card fields/network and disabled checkout.");
})().catch(e=>{console.error(e);process.exitCode=1;});
