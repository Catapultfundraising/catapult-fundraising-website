// Fictional-only actual model/store/service/route and rendered editor regressions. No external requests.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), Module = require("node:module"), ts = require("typescript");
const root = process.cwd(), original = Module._load;
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, "utf8"), { fileName:f, compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,resolveJsonModule:true} }).outputText, f);
let session = null, store, transport, lease = async()=>{};
Module._load = function(n,p,main) {
  if (n === "server-only") return {};
  if (n === "@/lib/campaign-platform/server") return { currentSession:async()=>session,getStore:async()=>store };
  if (n === "@/lib/campaign-platform/ai-complete") return { complete:(...a)=>transport(...a) };
  if (n === "@/lib/campaign-platform/client-access") return { authorizeCampaignDownload:async()=>lease };
  if (n.startsWith("@/")) n = path.join(root,n.slice(2));
  return original.call(this,n,p,main);
};
const {MemoryStore} = require("../lib/campaign-platform/store.ts");
const {withInfo,generateCase,websiteHtml} = require("../lib/campaign-platform/campaign-info.ts");
const {narrativeFacts,narrativeSource,parseNarrative,publicPhotos,draftPrompt} = require("../lib/campaign-platform/narrative.ts");
const {createNarrativeDraft} = require("../lib/campaign-platform/draft-service.ts");
const route = require("../app/api/campaign-platform/drafts/route.ts");
let passes = 0;
async function test(name,fn) { await fn();passes++;console.log(`ok ${passes} - ${name}`); }
const owner={email:"author@example.invalid",tenantId:"owner-partition"},member={email:"member@example.invalid",tenantId:"member-partition"},other={email:"other@example.invalid",tenantId:"other-partition"};
const info=withInfo({orgName:"Fictional Harbor Center",projectName:"Learning Together",mission:"Help neighbors learn.",need:"Families need a place to study.",project:"Create a reading room.",story:"The center offers weekly reading sessions.",impact:["120 learners attended in 2025."],facts:["The center opened in 2010."]});
info.docs=[{name:"Private memo",text:"PRIVATE_SOURCE_NEVER_IN_AI"}];info.setup={version:1,step:0,completed:false,values:{beneficiaries:"Local families",whyNow:"Our lease ends in 2027.",goalStatus:"preliminary",currency:"USD",reportingContact:"PRIVATE_PLANNING_CONTACT"},attachments:[]};
const campaign={id:"t-narrative-12345",name:info.orgName,goal:5000000,createdAt:"",gifts:[],prospects:[],info,notes:{"a":[{note:"PRIVATE_PROSPECT_NOTE"}]}};
const ref={id:campaign.id,tenantId:owner.tenantId};
const body=()=>({campaignId:ref.id,ownerTenant:ref.tenantId,kind:"case",source:narrativeSource(info,campaign.goal,"case")});
const prose=JSON.stringify({title:"A Place to Learn",sections:[{heading:"A welcoming reading room",paragraphs:[{text:"Families need a place to study. The center will create a reading room where local families can learn.",factIds:["need","project","beneficiaries"]}]},{heading:"Building on experience",paragraphs:[{text:"In 2025, 120 learners attended reading sessions.",factIds:["impact0"]}]}]});
function gate(){let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve};}
const request = b=>new Request("https://fictional.invalid/api/campaign-platform/drafts",{method:"POST",headers:{"content-type":"application/json",origin:"https://fictional.invalid"},body:JSON.stringify(b)});
(async()=>{
  store=new MemoryStore();for(const s of [owner,member,other])await store.createAccount(s.email,"fictional-password-123",s.tenantId);await store.saveCampaign(owner,campaign);session=owner;
  await test("AI allowlist excludes private files, planning contacts and prospect notes",()=>{assert.doesNotMatch(draftPrompt(narrativeFacts(info,campaign.goal,"case"),"case"),/PRIVATE_/);});
  await test("instructions explicitly require paragraphs, source facts and no hype/dashes",()=>{assert.match(draftPrompt([], "website"),/No bullets/);assert.match(draftPrompt([], "website"),/not image content|client's supplied captions/);});
  let draft;
  await test("owner receives actual grounded parsed paragraph draft",async()=>{draft=await createNarrativeDraft(store,owner,body(),async()=>prose);assert.equal(draft.document.sections[1].paras[0],"In 2025, 120 learners attended reading sessions.");});
  await test("generated document persists through real store reopen and owns case screen model",async()=>{await store.saveCampaign(owner,{...campaign,info:{...info,caseDraft:draft}});const saved=await store.getCampaign(owner,ref.id);assert.deepEqual(generateCase(saved.info,saved.goal),draft.document);});
  await test("source is independent of generated draft, enabling persisted edits",()=>assert.equal(narrativeSource({...info,caseDraft:draft},campaign.goal,"case"),body().source));
  await test("unsupported numeric claims rejected",()=>assert.throws(()=>parseNarrative(prose.replace("120 learners","999 learners"),narrativeFacts(info,campaign.goal,"case")),/unsupported/));
  await test("invented source references rejected",()=>assert.throws(()=>parseNarrative(prose.replace('"impact0"','"donor-secret"'),narrativeFacts(info,campaign.goal,"case")),/grounded/));
  await test("HTML and bullet/em-dash output rejected rather than unsafe rendering",()=>{assert.throws(()=>parseNarrative(prose.replace("A Place to Learn","<script>"),narrativeFacts(info,1,"case")));assert.throws(()=>parseNarrative(prose.replace("Families need","Families — need"),narrativeFacts(info,1,"case")));});
  await test("wrong account cannot draft another campaign",async()=>assert.rejects(()=>createNarrativeDraft(store,other,body(),async()=>{throw Error("Must not reach AI");}),/access|found|permission/i));
  const invite=await store.access(owner,{op:"invite",ref,email:member.email,role:"viewer"});await store.access(member,{op:"redeem",token:invite.token});
  await test("viewer cannot generate; no provider call",async()=>assert.rejects(()=>createNarrativeDraft(store,member,body(),async()=>{throw Error("Must not reach AI");}),/administrators and staff/));
  await store.access(owner,{op:"member",ref,email:member.email,role:"staff"});
  await test("staff can draft their campaign",async()=>assert.ok((await createNarrativeDraft(store,member,body(),async()=>prose)).generatedAt));
  await test("downgrade during AI drops completion",async()=>{const g=gate();const pending=createNarrativeDraft(store,member,body(),async()=>{g.resolve();await wait.promise;return prose});const wait=gate();await g.promise;await store.access(owner,{op:"member",ref,email:member.email,role:"viewer"});wait.resolve();await assert.rejects(()=>pending,/administrators and staff/);});
  await test("edit during AI drops stale result",async()=>{const g=gate(),wait=gate();const pending=createNarrativeDraft(store,owner,body(),async()=>{g.resolve();await wait.promise;return prose});await g.promise;await store.saveCampaign(owner,{...campaign,info:{...info,need:"A changed need"}});wait.resolve();await assert.rejects(()=>pending,/changed/);await store.saveCampaign(owner,campaign);});
  await test("provider failure is not a fake AI-success/template",async()=>assert.rejects(()=>createNarrativeDraft(store,owner,body(),async()=>null),/unavailable/));
  await test("unsaved source conflict refuses draft without provider",async()=>assert.rejects(()=>createNarrativeDraft(store,owner,{...body(),source:"changed"},async()=>{throw Error("Must not reach");}),/not saved|changed/));
  await test("route unauthenticated401 and viewer403 are no-store",async()=>{session=null;assert.equal((await route.POST(request(body()))).status,401);session=member;const r=await route.POST(request(body()));assert.equal(r.status,403);assert.equal(r.headers.get("cache-control"),"no-store");session=owner;});
  await test("actual route passes purpose-sized completion and returns truthful503 on failure",async()=>{transport=async(...args)=>{assert.equal(args[4],2400);assert.deepEqual(args[5],narrativeFacts(info,campaign.goal,"case").map(f=>f.id));return null};const r=await route.POST(request(body()));assert.equal(r.status,503);const error=await r.json();assert.match(error.error,/existing draft has not changed/);assert.equal(error.code,"provider_unavailable");});
  await test("actual route succeeds with ai:true only after validated completion",async()=>{transport=async()=>prose;const r=await route.POST(request(body()));assert.equal(r.status,200);assert.equal((await r.json()).ai,true);});
  const photo={id:"photo1",data:"data:image/jpeg;base64,/9j/YWJj",alt:'Room & library "corner"',caption:"A <quiet> reading space.",public:false,placement:"hero"};
  await test("private photos are not public or sent to AI",()=>{const i={...info,websitePhotos:[photo]};assert.equal(publicPhotos(i).length,0);assert.doesNotMatch(websiteHtml(i,campaign.goal,null,false),/\/9j\//);assert.doesNotMatch(narrativeSource(i,1,"website"),/Room & library/);});
  await test("public photos need alt text; data URL/SVG/remote URLs rejected",()=>{for(const data of ["https://evil.invalid/a.jpg","data:image/svg+xml;base64,PHN2Zz4=",photo.data])assert.equal(publicPhotos({...info,websitePhotos:[{...photo,public:true,data,alt:""}]}).length,0);});
  await test("selected photo embeds safely with escaped alt/caption and chosen placement",()=>{const html=websiteHtml({...info,websitePhotos:[{...photo,public:true}],websiteDraft:draft},1,null,false);assert.match(html,/Room &amp; library &quot;corner&quot;/);assert.match(html,/A &lt;quiet&gt; reading space/);assert.ok(html.indexOf("<figure>")<html.indexOf("A welcoming reading room"));assert.match(html,/Powered by Catapult Launch/);});
  await test("saved website narrative owns HTML paragraphs without exposing private case inputs",()=>{const html=websiteHtml({...info,websiteDraft:draft},campaign.goal,null,false);assert.match(html,/<p>In 2025, 120 learners/);assert.doesNotMatch(html,/PRIVATE_/);});
  // Render actual editor to exercise stale fetch/JSON/scope continuations.
  const {JSDOM}=require("jsdom"),dom=new JSDOM("<!doctype html><html><body></body></html>",{url:"https://fictional.invalid/campaign-platform-preview"});
  for(const k of ["window","document","navigator","HTMLElement","Event","MouseEvent"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
  globalThis.IS_REACT_ACT_ENVIRONMENT=true;
  const React=require("react"),{createRoot}=require("react-dom/client"),{NarrativeEditor,WebsitePhotos}=require("../components/campaign-narrative-editor.tsx"),act=React.act;
  let container,renderRoot,changes=[],props;const h=React.createElement;
  async function mount(extra={}){container=document.createElement("div");document.body.appendChild(container);renderRoot=createRoot(container);props={info,goal:campaign.goal,onInfo:i=>changes.push(i),campaignId:campaign.id,ownerTenant:owner.tenantId,...extra};changes=[];await act(async()=>renderRoot.render(h(NarrativeEditor,{...props,kind:"case"})));}
  async function unmount(){await act(async()=>renderRoot.unmount());container.remove();}
  async function click(){await act(async()=>container.querySelector("button").click());}
  await test("rendered delayed JSON cannot overwrite changed campaign edits",async()=>{await mount();const j=gate();global.fetch=async()=>({ok:true,json:()=>j.promise});await click();props={...props,info:{...info,need:"New need"}};await act(async()=>renderRoot.render(h(NarrativeEditor,{...props,kind:"case"})));await act(async()=>j.resolve({ai:true,draft}));assert.equal(changes.length,0);assert.match(container.textContent,/current work was kept/);await unmount();});
  await test("rendered completion after unmount cannot save into next campaign",async()=>{await mount();const g=gate();global.fetch=()=>g.promise;await click();await unmount();await act(async()=>g.resolve({ok:true,json:async()=>({ai:true,draft})}));assert.equal(changes.length,0);});
  await test("rendered provider error preserves previous editable draft",async()=>{await mount({info:{...info,caseDraft:draft}});global.fetch=async()=>({ok:false,json:async()=>({error:"AI unavailable; saved work kept"})});await click();assert.equal(changes.length,0);assert.match(container.textContent,/AI unavailable/);assert.match(container.textContent,/AI-assisted draft/);await unmount();});
  await test("rendered viewer generation disabled",async()=>{await mount({readOnly:true});assert.equal(container.querySelector("button").disabled,true);await unmount();});
  await test("rendered valid AI completion saves actual paragraphs",async()=>{await mount();global.fetch=async()=>({ok:true,json:async()=>({ai:true,draft})});await click();assert.equal(changes.length,1);assert.deepEqual(changes[0].caseDraft.document,draft.document);await unmount();});
  await test("rendered photo input is explicitly constrained to its mobile container",async()=>{await mount();await act(async()=>renderRoot.render(h(WebsitePhotos,props)));const input=container.querySelector('input[type=file]');for(const c of ["min-w-0","w-full","max-w-full"])assert.ok(input.classList.contains(c));await unmount();});
  console.log(`# ${passes} narrative/website-photo/service/role/race regressions passed; all accounts fictional, no real network.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
