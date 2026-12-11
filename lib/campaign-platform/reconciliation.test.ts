import test from "node:test";
import assert from "node:assert/strict";
import { reviewRefresh, type ReconciliationChoice } from "./refresh";
import { autoMap, buildGifts, GIFT_FIELDS, readTable, type TenantRecord } from "./tenant";
import { withIdentities } from "./identity";
import { addGift, applyEdit } from "./adapter";
const file=(amount=200)=>{const f=readTable(`Prospect ID,Addressee / full name,Campaign gift or pledge amount,Gift or pledge\nA,Fictional Person,${amount},Pledge`);return {...f,map:autoMap(f.headers,GIFT_FIELDS)};};
function fixture(){const f=file(100);return withIdentities({id:"c",name:"Org",goal:1e6,createdAt:"",prospects:[],...buildGifts(f.rows,f.map)} as TenantRecord);}
const review=(t:TenantRecord,choices:Record<string,ReconciliationChoice>={},amount=200)=>{const f=file(amount);return reviewRefresh(t,f.rows,f.map,false,choices);};
function choose(t:TenantRecord,action:ReconciliationChoice["action"]){const r=review(t);return review(t,{"100001":{action,fingerprint:r.differences[0].fingerprint}});}
test("explicit mode blocks unresolved money differences and defaults to saved, never infers payments",()=>{
  const t=fixture(),r=review(t);
  assert.equal(r.unresolved,1);assert.deepEqual(r.campaign.gifts,t.gifts);
  assert.equal(r.differences[0].incoming.outstanding,200);assert.equal(r.differences[0].incoming.received,0);
  assert.deepEqual(choose(t,"keep").campaign.gifts,t.gifts);
});
test("replace import-managed balance preserves EVERY manual and unknown row exactly",()=>{
  let t=addGift(fixture(),"Fictional Person",25,"gift",null);
  t.gifts.push({donor:"Fictional Person",amount:12,kind:"pledge",date:"2025-01-01"});
  t=applyEdit(t,100001,{ask:55,solicitor:"Staff"});
  const original=JSON.stringify(t),r=choose(t,"replace");
  assert.equal(r.unresolved,0);
  assert.deepEqual(r.campaign.gifts.filter(g=>g.origin!=="import"),t.gifts.filter(g=>g.origin!=="import"));
  assert.deepEqual(r.campaign.gifts.filter(g=>g.origin==="import").map(g=>[g.amount,g.kind]),[[200,"pledge"]]);
  assert.deepEqual(r.campaign.edits,t.edits);assert.deepEqual(r.campaign.constituents!.map(c=>[c.cptid,c.recordKey]),t.constituents!.map(c=>[c.cptid,c.recordKey]));
  assert.equal(JSON.stringify(t),original);
});
test("manual reconcile is explicitly held/unresolved in persisted receipt, not a money edit",()=>{
  const t=fixture(),r=choose(t,"manual"),restored=JSON.parse(JSON.stringify(r.campaign));
  assert.deepEqual(r.campaign.gifts,t.gifts);
  assert.equal(restored.reconciliation.entries[0].choice,"manual");
  assert.equal(review(restored,{},100).unresolved,1,"even matching later file needs explicit held resolution");
});
test("review is bound to original and incoming source, stale choice cannot apply to new money",()=>{
  const t=fixture(),r=review(t),choices={"100001":{action:"replace" as const,fingerprint:r.differences[0].fingerprint}};
  assert.equal(review(addGift(t,"Fictional Person",25,"gift",null),choices).unresolved,1);
  assert.equal(review(t,choices,300).unresolved,1);
  assert.equal(review({...t,id:"other"},choices).unresolved,1);
});
test("unknown-only legacy balance is never erased by reviewed replacement",()=>{
  const t=fixture();delete t.gifts[0].origin;
  const r=choose(t,"replace");
  assert.deepEqual(r.campaign.gifts[0],t.gifts[0]);assert.equal(r.campaign.gifts.length,2);
  assert.equal(r.differences[0].unknown.outstanding,100);
});
