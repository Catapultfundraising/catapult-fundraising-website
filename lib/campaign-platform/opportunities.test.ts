import test from "node:test";
import assert from "node:assert/strict";
import { additionalOpportunity, reviewOpportunity } from "./opportunities";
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
