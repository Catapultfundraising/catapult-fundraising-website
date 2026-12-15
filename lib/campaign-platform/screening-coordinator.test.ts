import test from "node:test";
import assert from "node:assert/strict";
import { MemoryStore } from "./store";
import { ScreeningCoordinator } from "./screening-coordinator.server";
import { AccessError } from "./access-model";
import type { ScreeningResult } from "./screening-model";
import type { TenantRecord } from "./tenant";
const owner={email:"coordinator@example.invalid",tenantId:"fictional-coordinator"};
const staff={email:"staff-coordinator@example.invalid",tenantId:"fictional-staff"};
const ref={tenantId:owner.tenantId,id:"coordinator-campaign"};
const result:ScreeningResult={source:"donorsearch",identityReview:"required",capacityHorizonYears:5,
 estimatedCapacity:100000,rating:"C",hasDetailedRecords:true,identityEvidence:[{section:"Tax owner",name:"Fictional Example",address:"",city:"",state:"NV",quality:"1"}]};
async function fixture(){
 const store=new MemoryStore();await store.createAccount(owner.email,"fictional-password",owner.tenantId);
 await store.createAccount(staff.email,"fictional-password",staff.tenantId);
 await store.saveCampaign(owner,{id:ref.id,name:"Fictional",goal:1e6,createdAt:"",gifts:[],prospects:[],
   constituents:[{cptid:100001,recordKey:"a",name:"Fictional Example",state:"NV",given:0,profile:{id:"A",first:"Fictional",last:"Example"}}]} as TenantRecord);
 const invite=await store.access(owner,{op:"invite",ref,email:staff.email,role:"staff"}) as {token:string};
 await store.access(staff,{op:"redeem",token:invite.token});
 const p=await store.screening(owner,{op:"prepare",ref,cptid:100001}) as {id:string};
 return {store,id:p.id};
}
test("default-off and independent paid/read gates perform zero storage/provider operations",async()=>{
 let calls=0;const store={screening:async()=>{calls++;throw Error("must not call");}};
 const provider={submit:async()=>{calls++;return result;},readStored:async()=>{calls++;return result;}};
 await assert.rejects(new ScreeningCoordinator(store).execute(owner,ref,{op:"list"}));
 for(const op of ["submit","recover"])await assert.rejects(new ScreeningCoordinator(store,{enabled:true,provider}).execute(owner,ref,{op,id:"0".repeat(20)}));
 assert.equal(calls,0);
});
test("ambiguous submission is never resent; explicit recovery only reads saved provider ID",async()=>{
 const {store,id}=await fixture();let submits=0,reads=0;
 const coordinator=new ScreeningCoordinator(store,{enabled:true,allowPaidSubmission:true,allowStoredRead:true,provider:{
   submit:async got=>{assert.equal(got,id);submits++;throw Error("https://provider.invalid/?key=fictional-private-key");},
   readStored:async got=>{assert.equal(got,id);reads++;return result;}}});
 await assert.rejects(coordinator.execute(owner,ref,{op:"submit",id}),e=>e instanceof AccessError&&!e.message.includes("fictional-private-key"));
 await assert.rejects(coordinator.execute(owner,ref,{op:"submit",id}));
 assert.equal(submits,1);assert.equal(reads,0);
 assert.equal((await coordinator.execute(owner,ref,{op:"recover",id}) as any).status,"review-required");
 assert.equal(reads,1);assert.equal(submits,1);
 assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds,undefined);
 await coordinator.execute(owner,ref,{op:"review",id,decision:"accept",reason:"Fictional identity evidence checked",confirmed:true});
 assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds?.capacity,100000);
});
test("revocation after claim but before provider validation sends no provider request",async()=>{
 const {store,id}=await fixture();let calls=0,once=true;
 const wrapped={screening:async(s:typeof owner,c:any)=>{
   if(c.op==="validate"&&once){once=false;await store.access(owner,{op:"member",ref,email:staff.email,role:null});}
   return store.screening(s,c);
 }};
 const coordinator=new ScreeningCoordinator(wrapped,{enabled:true,allowPaidSubmission:true,provider:{
   submit:async()=>{calls++;return result;},readStored:async()=>{calls++;return result;}}});
 await assert.rejects(coordinator.execute(staff,ref,{op:"submit",id}),e=>e instanceof AccessError&&e.code==="denied");
 assert.equal(calls,0);
});
test("post-await downgrade denies completion; source edits become stale, never auto-apply",async()=>{
 for(const change of ["role","identity"]){
   const {store,id}=await fixture();let release!:(v:ScreeningResult)=>void,entered!:()=>void;
   const started=new Promise<void>(r=>entered=r),gate=new Promise<ScreeningResult>(r=>release=r);
   const coordinator=new ScreeningCoordinator(store,{enabled:true,allowPaidSubmission:true,provider:{
     submit:async()=>{entered();return gate;},readStored:async()=>result}});
   const running=coordinator.execute(staff,ref,{op:"submit",id});
   await started;
   if(change==="role")await store.access(owner,{op:"member",ref,email:staff.email,role:"viewer"});
   else {const t=(await store.getCampaign(owner,ref.id))!;t.constituents![0].profile!.last="Different";await store.saveCampaign(owner,t);}
   release(result);
   if(change==="role")await assert.rejects(running,e=>e instanceof AccessError&&e.code==="denied");
   else assert.equal((await running as any).status,"stale");
   assert.equal((await store.getCampaign(owner,ref.id))!.constituents![0].ds,undefined);
 }
});
