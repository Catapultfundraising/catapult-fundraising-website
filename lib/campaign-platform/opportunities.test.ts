import test from "node:test";
import assert from "node:assert/strict";
import { additionalOpportunity, campaignOpportunity, reviewOpportunity } from "./opportunities";
import { withIdentities } from "./identity";
import { applyEdit, addGift, tenantToDonors } from "./adapter";
import { seatGiftChart } from "@/lib/demo-dashboard/gift-chart-seating";
import { campaignTotals, DEMO_DONORS } from "@/lib/demo-dashboard/data";
import { runReport, DEFAULT_SETUP } from "@/lib/demo-dashboard/logic";
import { prospectContext } from "./prospect-answers";
import type { TenantRecord } from "./tenant";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CampaignOpportunities } from "@/components/campaign-opportunities";
Object.assign(globalThis, { React });
const fixture = () => withIdentities({
  id:"fictional",name:"Fictional Fund",goal:2500000,createdAt:"",
  gifts:[{donor:"Fictional Person",amount:100000,kind:"gift",date:null,origin:"import"},
    {donor:"Fictional Person",amount:50000,kind:"pledge",date:null,origin:"import"}],
  prospects:[],constituents:[{name:"Fictional Person",state:"NV",given:150000,
    profile:{id:"A"},ds:{source:"donorsearch",confidence:"high",capacity:400000,rating:"B"}}],
} as TenantRecord);
test("supplied evidence proposal requires review; no auto-seating or source mutation",()=>{
  const t=fixture(),raw=JSON.stringify(t),p=additionalOpportunity(t,100001)!;
  assert.equal(p.proposed,250000);assert.equal(p.accepted,false);
  assert.equal(seatGiftChart(t.goal,tenantToDonors(t)).flatMap(s=>s.prospects).length,0);
  assert.equal(JSON.stringify(t),raw);
});
test("accept/change/reject persist distinctly, do not change money, manual asks or notes",()=>{
  const t=applyEdit(fixture(),100001,{ask:123,solicitor:"Fictional Staff"}),p=additionalOpportunity(t,100001)!;
  assert.throws(()=>reviewOpportunity(t,100001,p.fingerprint,"accept",200000,""),/amount/);
  assert.throws(()=>reviewOpportunity(t,100001,p.fingerprint,"change",200000,""),/reason/);
  for(const action of ["accept","change","reject"] as const){
    const result=reviewOpportunity(t,100001,p.fingerprint,action,action==="accept"?250000:200000,"Staff reviewed evidence");
    assert.deepEqual(result.gifts,t.gifts);assert.deepEqual(result.edits,t.edits);
    const restored=JSON.parse(JSON.stringify(result)),d=tenantToDonors(restored)[0];
    assert.equal(d.pledge?.amount,150000);assert.equal(d.pledge?.payments[0].amount,100000);
    assert.equal(!!d.additionalAsk,action!=="reject");
    assert.equal(d.ask,action==="accept"?250000:action==="change"?200000:123);
  }
});
test("approved additional ask appears in displayed chart/reports/CAT while existing commitment remains",()=>{
  const t=fixture(),p=additionalOpportunity(t,100001)!;
  const accepted=reviewOpportunity(t,100001,p.fingerprint,"accept",250000,"");
  const donors=tenantToDonors(accepted),rows=seatGiftChart(t.goal,donors);
  assert.equal(rows.find(s=>s.row.level===250000)?.prospects[0].name,"Fictional Person");
  assert.equal(rows.flatMap(s=>s.committed).length,1);
  assert.equal(runReport({...DEFAULT_SETUP,status:"open"},donors).length,1);
  assert.equal(campaignTotals(donors,t.goal).committed,150000);
  assert.match(prospectContext(accepted,"Fictional Person"),/"review":"accept"/);
  assert.match(prospectContext(accepted,"Fictional Person"),/"giftChartLevel":100000/);
  assert.match(prospectContext(accepted,"Fictional Person"),/"additionalGiftChartLevel":250000/);
});
test("changed source/identity/goal/commitment/exclusion invalidates or blocks acceptance",()=>{
  const t=fixture(),p=additionalOpportunity(t,100001)!;
  const accepted=reviewOpportunity(t,100001,p.fingerprint,"accept",250000,"");
  const variations=[
    {...accepted,id:"different-campaign"},
    {...accepted,access:{tenantId:"different-owner",role:"administrator" as const,owner:true}},
    addGift(accepted,"Fictional Person",1,"gift",null),
    {...accepted,goal:3000000},
    {...accepted,constituents:accepted.constituents!.map(c=>({...c,name:"Renamed"}))},
    {...accepted,constituents:accepted.constituents!.map(c=>({...c,profile:{id:"B"}}))},
    {...accepted,constituents:accepted.constituents!.map(c=>({...c,excluded:"Do not solicit"}))},
    applyEdit(accepted,100001,{stage:"Declined"}),
  ];
  for(const changed of variations){
    assert.equal(tenantToDonors(changed)[0].additionalAsk,undefined);
    assert.throws(()=>reviewOpportunity(changed,100001,p.fingerprint,"accept",250000,""));
  }
});
test("sample, unreviewed, missing, insufficient and excluded evidence stays unassigned",()=>{
  for(const patch of [{source:"sample"},{confidence:"review"},{capacity:100000},{capacity:NaN}]){
    const t=fixture();Object.assign(t.constituents![0].ds!,patch);
    assert.equal(additionalOpportunity(t,100001)?.proposed,0);
  }
  const t=fixture();delete t.constituents![0].ds;assert.equal(additionalOpportunity(t,100001)?.proposed,0);
});
test("generic dashboard has no additional marker; its chart/totals do not gain repeat donors",()=>{
  const seats=seatGiftChart(5000000,DEMO_DONORS);
  assert.ok(seats.flatMap(s=>s.prospects).every(d=>!d.pledge));
  assert.equal(campaignTotals(DEMO_DONORS,5000000).openAsks,
    DEMO_DONORS.filter(d=>!d.pledge&&d.ask&&d.stage!=="Declined").reduce((n,d)=>n+d.ask,0));
});
test("viewer sees evidence without approval controls; campaign props own decisions, not component state",()=>{
  const t=fixture(),render=(campaign:TenantRecord,readOnly:boolean)=>renderToStaticMarkup(createElement(CampaignOpportunities,{campaign,readOnly,onChange:()=>{throw Error("render cannot mutate");}}));
  assert.match(render(t,false),/Save opportunity decision/);
  assert.doesNotMatch(render(t,true),/Save opportunity decision|name="action"/);
  const p=additionalOpportunity(t,100001)!;
  const accepted=reviewOpportunity(t,100001,p.fingerprint,"accept",250000,"");
  assert.match(render(accepted,true),/Reviewed: accept/);
  assert.doesNotMatch(render({...t,id:"different",gifts:[],constituents:[]},true),/Fictional Person|Reviewed: accept/);
});
test("corrupt accepted decisions cannot seat an unsupported or nonfinite amount",()=>{
  const t=fixture(),p=additionalOpportunity(t,100001)!;
  const saved=reviewOpportunity(t,100001,p.fingerprint,"accept",250000,"");
  for(const amount of [Infinity,NaN,999999,"250000"]){
    const broken=JSON.parse(JSON.stringify(saved));broken.opportunities.a ??= broken.opportunities[Object.keys(broken.opportunities)[0]];
    for(const key of Object.keys(broken.opportunities))broken.opportunities[key].amount=amount;
    assert.equal(additionalOpportunity(broken,100001)?.accepted,false);
  }
});
const firstGift = () => {
  const t=fixture();t.gifts=[];t.constituents![0].given=0;
  return applyEdit(t,100001,{ask:100000,solicitor:"Fictional Staff"});
};
test("first-gift migration is per person: legacy placement remains until explicit staff review",()=>{
  const t=firstGift(),original=JSON.stringify(t),p=campaignOpportunity(t,100001)!;
  assert.equal(p.additional,false);assert.equal(additionalOpportunity(t,100001),null);
  assert.equal(p.proposed,400000);assert.equal(p.reviewed,false);
  const donor=tenantToDonors(t)[0];assert.equal(donor.ask,100000);
  assert.ok(donor.flags.includes("Legacy/unreviewed placement retained"));
  assert.equal(seatGiftChart(t.goal,[donor]).flatMap(s=>s.prospects).length,1);
  assert.match(prospectContext(t,"Fictional Person"),/"review":"legacy-unreviewed"/);
  assert.equal(JSON.stringify(t),original);
});
test("first-gift accept/change/reject control seating without rewriting original values",()=>{
  const t=firstGift(),p=campaignOpportunity(t,100001)!;
  for(const action of ["accept","change","reject"] as const){
    const reviewed=reviewOpportunity(t,100001,p.fingerprint,action,action==="accept"?400000:250000,"Reviewed supplied evidence");
    const restored=JSON.parse(JSON.stringify(reviewed)),d=tenantToDonors(restored)[0];
    assert.equal(d.ask,action==="accept"?400000:action==="change"?250000:0);
    assert.equal(d.additionalAsk,undefined);assert.equal(d.pledge,null);
    assert.deepEqual(reviewed.edits,t.edits);assert.deepEqual(reviewed.gifts,t.gifts);
    assert.deepEqual(reviewed.constituents,t.constituents);assert.deepEqual(reviewed.notes,t.notes);
    assert.equal(seatGiftChart(t.goal,[d]).flatMap(s=>s.prospects).length,action==="reject"?0:1);
    assert.match(prospectContext(restored,"Fictional Person"),new RegExp(`"review":"${action}"`));
  }
});
test("reviewed first-gift changed evidence pauses, never falls back to retained legacy ask",()=>{
  const t=firstGift(),p=campaignOpportunity(t,100001)!;
  const reviewed=reviewOpportunity(t,100001,p.fingerprint,"accept",400000,"");
  for(const changed of [
    {...reviewed,goal:3000000},applyEdit(reviewed,100001,{ask:99999}),
    {...reviewed,constituents:reviewed.constituents!.map(c=>({...c,ds:{...c.ds!,capacity:450000}}))},
    {...reviewed,constituents:reviewed.constituents!.map(c=>({...c,profile:{id:"changed-source"}}))},
  ]){
    assert.equal(campaignOpportunity(changed,100001)?.stale,true);
    assert.equal(tenantToDonors(changed)[0].ask,0);
    assert.equal(seatGiftChart(changed.goal,tenantToDonors(changed)).flatMap(s=>s.prospects).length,0);
    assert.match(prospectContext(changed,"Fictional Person"),/"review":"stale-paused"/);
  }
  const changed={...reviewed,goal:3000000},again=campaignOpportunity(changed,100001)!;
  const accepted=reviewOpportunity(changed,100001,again.fingerprint,"change",250000,"Reviewed changed goal");
  assert.equal(tenantToDonors(accepted)[0].ask,250000);
});
test("unsupported first-gift legacy placements may be rejected but never accepted as supported",()=>{
  const t=firstGift();t.constituents![0].ds!.source="sample";
  const p=campaignOpportunity(t,100001)!;
  assert.equal(p.proposed,0);assert.equal(tenantToDonors(t)[0].ask,100000);
  assert.throws(()=>reviewOpportunity(t,100001,p.fingerprint,"accept",400000,""));
  assert.throws(()=>reviewOpportunity(t,100001,p.fingerprint,"change",250000,"No evidence"));
  const rejected=reviewOpportunity(t,100001,p.fingerprint,"reject",0,"Insufficient supplied evidence");
  assert.equal(tenantToDonors(rejected)[0].ask,0);
  const html=renderToStaticMarkup(createElement(CampaignOpportunities,{campaign:t,readOnly:false,onChange:()=>{}}));
  assert.match(html,/Legacy\/unreviewed placement retained/);assert.match(html,/Reject proposal/);
  assert.doesNotMatch(html,/Accept suggested amount/);
  assert.doesNotMatch(renderToStaticMarkup(createElement(CampaignOpportunities,{campaign:t,readOnly:true,onChange:()=>{}})),/Save opportunity decision/);
});
