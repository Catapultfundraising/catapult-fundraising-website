// Fictional saved campaign, actual public projection, builder controls and HTML download.
// No AI, payments, hosting, provider, SQL or dispatch.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript");
const root=process.cwd(),load=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,resolveJsonModule:true}}).outputText,f);
let downloadChecks=0;
Module._load=function(n,p,main){
 if(n==="server-only")return{};
 if(n==="@/components/campaign-narrative-editor")return{NarrativeEditor:()=>null,WebsitePhotos:()=>null}; // unchanged AI/photo controls, separately covered
 if(n==="@/lib/campaign-platform/client-access")return{authorizeCampaignDownload:async()=>{downloadChecks++;return async()=>downloadChecks++}};
 if(n.startsWith("@/"))n=path.join(root,n.slice(2));
 return load.call(this,n,p,main);
};
const {websiteHtml,withInfo}=require("../lib/campaign-platform/campaign-info.ts");
const {WEBSITE_LAYOUTS,websiteLayout,paymentPortalUrl}=require("../lib/campaign-platform/website-layout.ts");
const {MemoryStore}=require("../lib/campaign-platform/store.ts");
const {JSDOM}=require("jsdom");
const info=withInfo({orgName:"Fictional Harbor Center",projectName:"A place to learn",contactEmail:"team@example.invalid",need:"A welcoming reading room.",project:"Improve our shared learning space.",facts:["The center opened in 2014."],
 websiteDraft:{document:{title:"A place to learn",sections:[{heading:"Our purpose",paras:["Neighbors need a welcoming reading room."]},{heading:"Our plans",paras:["Our preliminary campaign goal is $5,000,000."]}]}},
 docs:[{name:"PRIVATE_DOCUMENT",text:"PRIVATE_DOCUMENT_TEXT"}],
 setup:{version:1,step:4,values:{givingUrl:"https://payments.example.invalid/give?campaign=harbor&ref=client",primary:"#004990",accent:"#FFD51D",approvals:"PRIVATE_APPROVAL_CONTACT"},attachments:[{name:"PRIVATE_ATTACHMENT",data:"PRIVATE_BYTES",visibility:"internal"}]},
 websitePhotos:[{id:"private",data:"data:image/png;base64,cHJpdmF0ZQ==",alt:"PRIVATE_PHOTO",caption:"PRIVATE_CAPTION",public:false,placement:"hero"}]});
const owner={email:"site-owner@example.invalid",tenantId:"site-owner"},viewer={email:"site-viewer@example.invalid",tenantId:"site-viewer"};
const campaign={id:"site-fictional",name:info.orgName,goal:5000000,createdAt:"",gifts:[],prospects:[],info,notes:{a:[{note:"PRIVATE_PROSPECT"}]}};
const out=process.env.CP_SITE_PROOF_DIR||"/workspace/site-layout-evidence";fs.mkdirSync(out,{recursive:true});
(async()=>{
 assert.equal(WEBSITE_LAYOUTS.length,3);assert.equal(websiteLayout("unknown"),"standard");
 for(const value of ["http://pay.example.invalid","javascript:alert(1)","data:text/html,x","https://user:secret@example.invalid","//example.invalid","https://x.invalid/\nfoo","https://x.invalid/a b",'" onmouseover="alert(1)'])assert.equal(paymentPortalUrl(value),undefined,value);
 assert.equal(paymentPortalUrl("https://pay.example.invalid/a?x=1&y=2"),"https://pay.example.invalid/a?x=1&y=2");
 const store=new MemoryStore();for(const s of [owner,viewer])await store.createAccount(s.email,"fictional-password-123",s.tenantId);
 await store.saveCampaign(owner,campaign);
 const ref={tenantId:owner.tenantId,id:campaign.id},invite=await store.access(owner,{op:"invite",ref,email:viewer.email,role:"viewer"});await store.access(viewer,{op:"redeem",token:invite.token});
 for(const layout of WEBSITE_LAYOUTS){
  const next={...campaign,info:{...info,websiteSettings:{layout:layout.id,showThermometer:true}}};
  await store.saveCampaign(owner,next);const reopened=await store.getCampaign(owner,campaign.id);
  assert.equal(reopened.info.websiteSettings.layout,layout.id);assert.equal(reopened.info.setup.values.givingUrl,info.setup.values.givingUrl);
  const html=websiteHtml(reopened.info,campaign.goal,1250000,true),doc=new JSDOM(html).window.document;
  assert.equal(doc.body.className,`layout-${layout.id}`);assert.equal(doc.querySelectorAll("h1").length,1);assert.equal(doc.querySelector(".story").textContent,"Our purposeNeighbors need a welcoming reading room.Our plansOur preliminary campaign goal is $5,000,000.");
  assert.ok(doc.querySelector(".hero").classList.contains("no-photo"),"no empty photo column or tall placeholder when only private photos exist");
  assert.match(html,/25% of goal/);assert.match(html,/Powered by Catapult Launch/);assert.doesNotMatch(html,/PRIVATE_|<script|<form|<iframe/);
  const link=doc.querySelector("a.cta");assert.equal(link.href,info.setup.values.givingUrl);assert.equal(link.rel,"noopener noreferrer");assert.equal(link.getAttribute("referrerpolicy"),"no-referrer");assert.match(html,/&amp;ref=client/);
  assert.equal(doc.querySelectorAll("input").length,0);
  fs.writeFileSync(path.join(out,`${layout.id}.html`),html);
 }
 await assert.rejects(()=>store.saveCampaign(viewer,{...campaign,access:{tenantId:owner.tenantId,role:"viewer",owner:false}}),/permission|read|staff|access|denied/i);
 assert.doesNotMatch(websiteHtml({...info,setup:{...info.setup,values:{givingUrl:"javascript:alert(1)"}}},1,null,false),/javascript:|secure payment portal/);
 assert.match(websiteHtml({...info,setup:undefined},1,null,false),/Contact the campaign team/);
 assert.doesNotMatch(websiteHtml({...info,contactEmail:'"><script>alert(1)</script>',setup:undefined},1,null,false),/<script|mailto:/);
 const dom=new JSDOM("<div id='root'></div>",{url:"https://fictional.invalid/campaign-platform-preview"});
 for(const k of ["window","document","navigator","HTMLElement","Event","MouseEvent"])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});
 globalThis.IS_REACT_ACT_ENVIRONMENT=true;const React=require("react"),{createRoot}=require("react-dom/client"),{WebsitePanel}=require("../components/campaign-planning.tsx"),r=createRoot(document.getElementById("root")),act=React.act;
 let current={...info,websiteSettings:{layout:"editorial",showThermometer:true}},captured;
 const render=readOnly=>r.render(React.createElement(WebsitePanel,{info:current,goal:campaign.goal,raised:1250000,onInfo:i=>{current=i;render(readOnly)},onGoal:()=>{},readOnly}));
 await act(async()=>render(false));
 const select=document.querySelector("select");assert.equal(select.value,"editorial");
 await act(async()=>{select.value="impact";select.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.equal(current.websiteSettings.layout,"impact");
 const check=document.querySelector('input[type="checkbox"]');
 await act(async()=>check.click());assert.equal(current.websiteSettings.layout,"impact");assert.equal(current.websiteSettings.showThermometer,false);
 const url=document.querySelector('input[type="url"]');
 await act(async()=>{Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype,"value").set.call(url,"https://new-pay.example.invalid/give?a=1&b=2");url.dispatchEvent(new Event("input",{bubbles:true}));url.dispatchEvent(new Event("change",{bubbles:true}))});
 assert.equal(current.setup.values.givingUrl,"https://new-pay.example.invalid/give?a=1&b=2");
 assert.equal(current.setup.values.approvals,"PRIVATE_APPROVAL_CONTACT");assert.equal(current.setup.step,4);
 assert.equal(document.querySelector("iframe").getAttribute("srcdoc"),websiteHtml(current,campaign.goal,1250000,false));
 let emitted;global.URL.createObjectURL=b=>{emitted=b;return"blob:fictional"};global.URL.revokeObjectURL=()=>{};
 dom.window.HTMLAnchorElement.prototype.click=function(){captured=this.download};
 await act(async()=>document.querySelector("button").click());assert.match(captured,/campaign-page.html$/);assert.equal(await emitted.text(),document.querySelector("iframe").getAttribute("srcdoc"));assert.equal(downloadChecks,2);
 await act(async()=>render(true));for(const el of document.querySelectorAll("select,input"))assert.equal(el.disabled,true);
 await act(async()=>r.unmount());dom.window.close();
 console.log("PASS 3 layouts: actual store save/reopen, exact shared narrative/progress/private exclusions, HTTPS/external-safe links, actual builder layout/thermometer persistence, viewer controls and pre/post-lease HTML download parity. No external operations.");
})().catch(e=>{console.error(e);process.exitCode=1});
