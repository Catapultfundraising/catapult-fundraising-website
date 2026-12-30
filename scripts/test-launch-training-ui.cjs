// Actual normal training controls, fictional deferred HTTP only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module'),ts=require('typescript'),React=require('react'),{JSDOM}=require('jsdom');
const original=Module._load;Module._load=function(n,p,m){if(n.startsWith('@/'))n=path.join(process.cwd(),n.slice(2));return original.call(this,n,p,m);};
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText,f);
const dom=new JSDOM('<div id="root"></div>',{url:'https://fictional.invalid/campaign-platform-preview',pretendToBeVisual:true});
for(const k of ['window','document','navigator','HTMLElement','Node','Event','MouseEvent'])Object.defineProperty(globalThis,k,{value:dom.window[k],configurable:true});globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.crypto=require('node:crypto').webcrypto;window.confirm=()=>true;
const {createRoot}=require('react-dom/client'),root=createRoot(document.getElementById('root')),act=React.act,h=React.createElement;
const f=path.join(process.cwd(),'components/campaign-training.tsx'),m=new Module(f,module);m.filename=f;m.paths=module.paths;m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2017,esModuleInterop:true}}).outputText,f);
const Panel=m.exports.CampaignTraining,campaign={id:'A',access:{tenantId:'fictional',role:'administrator'}},calls=[];let denied=0;
global.fetch=(url,opts)=>new Promise(resolve=>{assert.equal(url,'/api/campaign-platform/training');calls.push({body:JSON.parse(opts.body),resolve});});
const button=t=>[...document.querySelectorAll('button')].find(b=>b.textContent===t),render=c=>act(async()=>root.render(h(Panel,{campaign:c,onDenied:()=>denied++}))),click=b=>act(async()=>{assert.ok(b);assert.equal(b.disabled,false);b.dispatchEvent(new MouseEvent('click',{bubbles:true}));}),reply=(n,status,v)=>act(async()=>calls[n].resolve({status,ok:status>=200&&status<300,json:async()=>v}));
(async()=>{
 await render(campaign);assert.equal(button('Prepare training review reference').disabled,true);assert.match(document.body.textContent,/Quote required. NOT CHARGED/);assert.equal(document.querySelectorAll('input').length,0);
 await click(button('Load saved training purchases'));await reply(0,200,{purchases:[]});await click(button('Prepare training review reference'));assert.equal(calls.length,1);assert.match(document.body.textContent,/Training request reference: [a-f0-9]{64}/);
 await click(button('Create separate TEST training checkout'));assert.equal(calls[1].body.offer,'remote');assert.deepEqual(Object.keys(calls[1].body).sort(),['confirmed','id','offer','op','ref']);
 const row={id:calls[1].body.id,state:'open',url:'https://checkout.stripe.com/c/fictional',purchase:'not-confirmed',handoff:null};await reply(1,200,row);
 const a=document.querySelector('a');assert.equal(a.rel,'noopener noreferrer');assert.equal(a.getAttribute('referrerpolicy'),'no-referrer');assert.equal(button('Create separate TEST training checkout').disabled,true);
 await click(button('Verify training payment'));assert.equal(calls[2].body.op,'reconcile');await reply(2,200,{...row,purchase:'paid-test-purchase',handoff:{status:'ready-for-operator-review',training:'Making the Ask and What to Say When',delivery:'NOT SCHEDULED OR DELIVERED'}});assert.match(document.body.textContent,/NOT SCHEDULED OR DELIVERED/);
 await click(button('Verify training payment'));await render({...campaign,id:'B'});await reply(3,200,row);assert.equal(document.querySelector('a'),null);
 await click(button('Load saved training purchases'));await render({...campaign,id:'B',access:{...campaign.access,role:'viewer'}});await reply(4,200,{purchases:[row]});assert.equal(document.querySelector('button'),null);assert.equal(document.querySelector('a'),null);assert.equal(denied,0);
 await act(async()=>root.unmount());console.log('PASS actual training UI: history-first, no-dispatch review reference, exact remote-only create, no card input, hosted privacy, paid-not-delivered handoff, deferred campaign and role denial. External calls 0.');
})().catch(e=>{console.error(e);process.exitCode=1;});
