import test from "node:test";
import assert from "node:assert/strict";
import { MemoryStore, type Session } from "./store";
import { CampaignAccess, AccessError, type AccessPort } from "./access-model";
import { CampaignScreening, runScreening, screeningId, type ScreeningResult } from "./screening-model";
import type { TenantRecord } from "./tenant";
import { preserveReviewedScreening } from "./screening-source";
const owner={email:"owner@example.invalid",tenantId:"fictional-owner"};
const staff={email:"staff@example.invalid",tenantId:"fictional-staff"};
const viewer={email:"viewer@example.invalid",tenantId:"fictional-viewer"};
const stranger={email:"other@example.invalid",tenantId:"fictional-other"};
const ref={tenantId:owner.tenantId,id:"fictional-campaign"};
const body=():TenantRecord=>({id:ref.id,name:"Fictional Fund",goal:2500000,createdAt:"",prospects:[],gifts:[
  {donor:"Fictional Anne Example",amount:1000,kind:"gift",date:null,origin:"manual"}],
  constituents:[{cptid:100001,recordKey:"person-a",name:"Fictional Anne Example",state:"NV",given:1000,
    profile:{id:"source-A",first:"Fictional-Anne",last:"Example",addr1:"123 Fictional-Only Way",city:"Exampleville",zip:"00000"}}],
  edits:{"person-a":{solicitor:"Fictional Staff",ask:12345}},notes:{"person-a":[]},nextCptid:100002});
const result:ScreeningResult={source:"donorsearch",identityReview:"required",capacityHorizonYears:5,estimatedCapacity:250000,
  rating:"B",hasDetailedRecords:true,identityEvidence:[{section:"Real estate: tax mailing owner",name:"Fictional-Anne Example",
    address:"123 Fictional-Only Way",city:"Exampleville",state:"NV",quality:"1"}]};
const denied=(e:unknown)=>e instanceof AccessError&&e.code==="denied";
const conflict=(e:unknown)=>e instanceof AccessError&&e.code==="conflict";
async function fixture(){
  const store=new MemoryStore();
  for(const s of [owner,staff,viewer,stranger])await store.createAccount(s.email,"fictional-password",s.tenantId);
  await store.saveCampaign(owner,body());
  for(const [s,role] of [[staff,"staff"],[viewer,"viewer"]] as const){
    const invitation=await store.access(owner,{op:"invite",ref,email:s.email,role}) as {token:string};
    await store.access(s,{op:"redeem",token:invitation.token});
  }
  const port=(store as unknown as {port:AccessPort}).port;
  const call=(s:Session,command:Record<string,unknown>)=>store.screening(s,{...command,ref} as never);
  const prepare=()=>call(owner,{op:"prepare",cptid:100001}) as Promise<{id:string}>;
  return {store,port,call,prepare};
}
test("prepare durably binds original identity/input, random ID, campaign and deduplication",async()=>{
 const {store,call,prepare}=await fixture(),before=await store.getCampaign(owner,ref.id);
 const a=await prepare(),b=await prepare();assert.match(a.id,/^[a-f0-9]{20}$/);assert.equal(a.id,b.id);
 const list=await call(owner,{op:"list"}) as any;
 assert.equal(list.requests.length,1);assert.equal(list.requests[0].input.firstName,"Fictional-Anne");
 assert.equal(list.requests[0].status,"queued");assert.equal(JSON.stringify(list).includes('"hash"'),false);
 assert.deepEqual(await store.getCampaign(owner,ref.id),before);
 assert.equal((await store.listCampaigns(owner)).length,1,"reserved registry never appears as campaign");
 await assert.rejects(store.getCampaign(owner,screeningId(ref.id)));
 await assert.rejects(store.saveCampaign(owner,{...body(),id:screeningId(ref.id)}));
});
test("missing first/last/state and exclusions refuse preparation, never guess full name",async()=>{
 const {store,prepare}=await fixture();
 for(const change of [(t:TenantRecord)=>delete t.constituents![0].profile!.first,
   (t:TenantRecord)=>{t.constituents![0].state="";},(t:TenantRecord)=>{t.constituents![0].excluded="Do not solicit";}]){
   const t=body();change(t);await store.saveCampaign(owner,t);await assert.rejects(prepare());
 }
});
test("viewer/cross-account and direct sidecar references cannot read or mutate protocol",async()=>{
 const {store,call,prepare}=await fixture();const p=await prepare();
 for(const actor of [viewer,stranger])for(const command of [{op:"list"},{op:"prepare",cptid:100001},{op:"claim",id:p.id,mode:"submit"}])
   await assert.rejects(call(actor,command),denied);
 await assert.rejects(store.screening(owner,{op:"list",ref:{tenantId:owner.tenantId,id:screeningId(ref.id)}}));
});
test("concurrent prepare and claims CAS safely: at most one new request / paid claim",async()=>{
 const {call,prepare}=await fixture();
 const queued=await Promise.allSettled([prepare(),prepare()]);
 assert.equal(queued.filter(r=>r.status==="fulfilled").length,1);
 const p=await prepare();
 const claims=await Promise.allSettled([call(owner,{op:"claim",id:p.id,mode:"submit"}),call(owner,{op:"claim",id:p.id,mode:"submit"})]);
 assert.equal(claims.filter(r=>r.status==="fulfilled").length,1);
 await assert.rejects(call(owner,{op:"claim",id:p.id,mode:"submit"}),conflict);
 const list=await call(owner,{op:"list"}) as any;assert.doesNotMatch(JSON.stringify(list),/"token"|"hash"/);
});
test("returned result remains identity-review-required; replay and summary-only acceptance denied",async()=>{
 const {store,call,prepare}=await fixture(),before=await store.getCampaign(owner,ref.id),p=await prepare();
 const claim=await call(owner,{op:"claim",id:p.id,mode:"submit"}) as any;
 await call(owner,{op:"finish",id:p.id,token:claim.token,outcome:"result",result:{...result,identityEvidence:[]}});
 assert.deepEqual(await store.getCampaign(owner,ref.id),before);
 await assert.rejects(call(owner,{op:"finish",id:p.id,token:claim.token,outcome:"result",result}),conflict);
 await assert.rejects(call(owner,{op:"review",id:p.id,decision:"accept",reason:"Checked",confirmed:true}));
 await call(owner,{op:"review",id:p.id,decision:"reject",reason:"No underlying identity evidence",confirmed:true});
 assert.deepEqual(await store.getCampaign(owner,ref.id),before);
});
test("explicit identity review atomically applies only DS evidence, preserving all money/manual data",async()=>{
 const {store,call,prepare}=await fixture(),before=(await store.getCampaign(owner,ref.id))!,p=await prepare();
 const claim=await call(staff,{op:"claim",id:p.id,mode:"submit"}) as any;
 await call(staff,{op:"finish",id:p.id,token:claim.token,outcome:"result",result});
 await assert.rejects(call(viewer,{op:"review",id:p.id,decision:"accept",reason:"Checked",confirmed:true}),denied);
 await call(staff,{op:"review",id:p.id,decision:"accept",reason:"Reviewed underlying owner/address against source",confirmed:true});
 const after=(await store.getCampaign(owner,ref.id))!;
 assert.deepEqual(after.gifts,before.gifts);assert.deepEqual(after.edits,before.edits);assert.deepEqual(after.notes,before.notes);
 assert.deepEqual([after.constituents![0].cptid,after.constituents![0].recordKey],[100001,"person-a"]);
 assert.deepEqual(after.constituents![0].ds?.capacity,250000);
 for(const invalid of [
   {...after,constituents:[]},
   {...after,constituents:[after.constituents![0],after.constituents![0]]},
   {...after,constituents:after.constituents!.map(c=>({...c,recordKey:"replacement-source"}))},
 ]){
   await assert.rejects(store.saveCampaign(owner,invalid));
   assert.deepEqual((await store.getCampaign(owner,ref.id))!.constituents,after.constituents);
 }
 const stale=structuredClone(before);stale.name="Safe manual organization edit";
 await store.saveCampaign(owner,stale);
 const protectedRecord=(await store.getCampaign(owner,ref.id))!;
 assert.equal(protectedRecord.name,stale.name);assert.deepEqual(protectedRecord.constituents![0].ds,after.constituents![0].ds);
 const renamed=structuredClone(protectedRecord);renamed.constituents![0].profile!.first="Changed";
 await store.saveCampaign(owner,renamed);
 assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds?.confidence,"review");
 await store.saveCampaign(owner,protectedRecord);
 assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds?.confidence,"review","old browser payload cannot restore confidence");
 await call(staff,{op:"review",id:p.id,decision:"accept",reason:"Source restored; identity rechecked explicitly",confirmed:true});
 assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds?.confidence,"high");
 await call(staff,{op:"review",id:p.id,decision:"reject",reason:"Retracting match after review",confirmed:true});
 assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds?.confidence,"review");
});
test("ordinary saves cannot fabricate server-reviewed provenance",async()=>{
 const {store}=await fixture(),t=body() as any;
 t.constituents[0].ds={source:"donorsearch",capacity:999,confidence:"high",rating:"A",provenance:{requestId:"fake"}};
 await assert.rejects(store.saveCampaign(owner,t));
 assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds,undefined);
});
test("legacy opaque access bodies are unaffected, but cannot erase protected evidence",()=>{
 assert.equal(preserveReviewedScreening('{"name":"original"}',"new body"),"new body");
 assert.equal(preserveReviewedScreening("old opaque","next opaque"),"next opaque");
 const protectedBody=body() as any;protectedBody.constituents[0].ds={provenance:{requestId:"protected"}};
 for(const next of ["new body","null","[]",'{"constituents":null}']){
  assert.throws(()=>preserveReviewedScreening(JSON.stringify(protectedBody),next));
 }
});
test("changed source/rating before completion produces stale result, not application",async()=>{
 const {store,call,prepare}=await fixture(),p=await prepare(),claim=await call(owner,{op:"claim",id:p.id,mode:"submit"}) as any;
 const changed=body();changed.constituents![0].profile!.addr1="456 Different Fictional Street";await store.saveCampaign(owner,changed);
 await assert.rejects(call(owner,{op:"validate",id:p.id,token:claim.token}),conflict);
 const finished=await call(owner,{op:"finish",id:p.id,token:claim.token,outcome:"result",result}) as any;
 assert.equal(finished.status,"stale");assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds,undefined);
 await assert.rejects(call(owner,{op:"review",id:p.id,decision:"accept",reason:"Wrong source",confirmed:true}),conflict);
});
test("revocation/downgrade during provider await denies finalization and cannot grant evidence",async()=>{
 const {store,call,prepare}=await fixture(),p=await prepare(),claim=await call(staff,{op:"claim",id:p.id,mode:"submit"}) as any;
 await store.access(owner,{op:"member",ref,email:staff.email,role:"viewer"});
 await assert.rejects(call(staff,{op:"finish",id:p.id,token:claim.token,outcome:"result",result}),denied);
 assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds,undefined);
});
test("ACL and campaign-body race between snapshot/write fail atomically",async()=>{
 for(const mutation of ["source","revoke"]){
   const {store,port,prepare}=await fixture();const real=port.commit.bind(port);let once=true;
   port.commit=async c=>{
     if(c.screening&&once){once=false;if(mutation==="source"){const t=body();t.name="Concurrent saved manual edit";await store.saveCampaign(owner,t);}
       else await store.access(owner,{op:"member",ref,email:staff.email,role:null});}
     return real(c);
   };
   await assert.rejects(store.screening(staff,{op:"prepare",ref,cptid:100001}),conflict);
   const list=await store.screening(owner,{op:"list",ref}) as any;assert.equal(list.requests.length,0);
 }
});
test("expired claims are GET-recovery-only; old lease cannot finalize or resubmit",async()=>{
 const {port}=await fixture();let now=1700000000000;
 const service=new CampaignScreening(new CampaignAccess(port,()=>now),port,()=>now);
 const p=await service.prepare(owner,ref,100001),claimed=await service.claim(owner,ref,p.id,"submit");
 now+=120001;
 await assert.rejects(service.claim(owner,ref,p.id,"submit"),conflict);
 const recovered=await service.claim(owner,ref,p.id,"recover");
 await assert.rejects(service.finish(owner,ref,p.id,claimed.token,"result",result),conflict);
 await service.finish(owner,ref,p.id,recovered.token,"result",result);
 assert.equal((await service.list(owner,ref)).requests[0].status,"review-required");
});
test("corrupt registry fails closed, never resets request IDs or permits new paid claims",async()=>{
 const {store,port,prepare}=await fixture();await prepare();
 const internals=store as unknown as {aclRows:Map<string,string>};
 internals.aclRows.set(`${ref.tenantId}/${screeningId(ref.id)}`,'{"kind":"corrupt"}');
 await assert.rejects(prepare(),e=>e instanceof AccessError&&e.code==="unavailable");
 await assert.rejects(runScreening(new CampaignScreening(new CampaignAccess(port),port),owner,{op:"list",ref}));
});
test("lost anchored registry and orphan registry fail closed, never reset paid history",async()=>{
 for(const missing of ["registry","anchor"]){
  const {store,prepare}=await fixture();await prepare();
  const rows=(store as unknown as {aclRows:Map<string,string>}).aclRows;
  if(missing==="registry")rows.delete(`${ref.tenantId}/${screeningId(ref.id)}`);
  else {
   const key=Array.from(rows.keys()).find(k=>k.startsWith(`${ref.tenantId}/cp-acl-`))!;
   const acl=JSON.parse(rows.get(key)!);delete acl.screening;rows.set(key,JSON.stringify(acl));
  }
  await assert.rejects(prepare(),e=>e instanceof AccessError&&e.code==="unavailable");
 }
});
test("ordinary save already in flight cannot overwrite a completed evidence review",async()=>{
 const {store,port,call,prepare}=await fixture(),p=await prepare();
 const claim=await call(owner,{op:"claim",id:p.id,mode:"submit"}) as any;
 await call(owner,{op:"finish",id:p.id,token:claim.token,outcome:"result",result});
 const stale=(await store.getCampaign(owner,ref.id))!;stale.name="Delayed stale save";
 const commit=port.commit.bind(port);let once=true;
 port.commit=async c=>{
  if(c.body&&!c.screening&&once){
   once=false;await call(owner,{op:"review",id:p.id,decision:"accept",reason:"Identity checked",confirmed:true});
  }
  return commit(c);
 };
 await assert.rejects(store.saveCampaign(owner,stale),conflict);
 const saved=(await store.getCampaign(owner,ref.id))!;
 assert.equal(saved.name,"Fictional Fund");assert.equal(saved.constituents![0].ds?.capacity,250000);
});
