// Fictional mixed balances through Launch's actual financial/display/export owners.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import React from "react";
import ExcelJS from "exceljs";
import { extractText } from "unpdf";
import { buildDashboard, type TenantRecord } from "../lib/campaign-platform/tenant";
import { tenantToDonors } from "../lib/campaign-platform/adapter";
import { campaignTotals } from "../lib/demo-dashboard/data";
import { seatGiftChart } from "../lib/demo-dashboard/gift-chart-seating";
import { buildGiftChart } from "../lib/gift-chart";
import { campaignByLevel } from "../lib/portal-v2/clients";
import { campaignContext } from "../lib/campaign-platform/assistant";
import { withInfo, websiteHtml } from "../lib/campaign-platform/campaign-info";
import { fundingSummary, clientBrand } from "../lib/campaign-platform/onboarding";
import { FIELDS, runReport, DEFAULT_SETUP } from "../lib/demo-dashboard/logic";
import { pdfBlob, xlsxBlob } from "../lib/demo-dashboard/export";
(globalThis as unknown as {React:typeof React}).React=React;
async function main(){
 const t:TenantRecord={id:"fictional-ledger",name:"Fictional Ledger Organization",goal:1000000,createdAt:"",prospects:[],constituents:[{name:"Fictional One",given:465000,state:"NV"},{name:"Fictional Two",given:50000,state:"NJ"}],gifts:[
  {origin:"import",donor:"Fictional One",kind:"gift",amount:165000,date:"2026-11-01"},
  {origin:"manual",donor:"Fictional One",kind:"pledge",amount:300000,date:"2026-11-02"},
  {origin:"import",donor:"Fictional Two",kind:"gift",amount:50000,date:"2026-11-03"},
 ],info:withInfo({orgName:"Fictional Ledger Organization",projectName:"Room to Learn",need:"A reading room.",project:"Provide a reading room.",setup:{version:1,step:0,attachments:[],values:{fundingSource:"ledger",otherFunding:"7000"}}})};
 const before=JSON.stringify(t),dash=buildDashboard(t);
 assert.equal(dash.raised,515000,"host/planning/public page committed total must be cash+outstanding, not per-donor max");
 assert.equal(dash.gifts,215000);assert.equal(dash.pledges,300000);assert.equal(dash.pctOfGoal,.515);
 const ds=tenantToDonors(t),totals=campaignTotals(ds,t.goal);
 assert.deepEqual([totals.received,totals.outstanding,totals.committed],[215000,300000,515000]);
 assert.equal(ds[0].pledge?.amount,465000);assert.equal(ds[0].pledge?.payments[0].amount,165000);
 const chart=seatGiftChart(t.goal,ds);
 assert.equal(chart.reduce((s,row)=>s+row.committed.reduce((n,d)=>n+(d.pledge?.amount??0),0),0),515000);
 const flattened=dash.levels.flatMap(l=>l.donors),one=flattened.find(d=>d.name==="Fictional One")!;
 assert.deepEqual([one.gifts,one.pledges,one.credit],[165000,300000,465000]);
 assert.deepEqual(one.items.map(x=>[x.kind,x.amount]),[["gift",165000],["pledge",300000]]);
 assert.match(campaignContext(t),/Total committed \(cash received plus outstanding pledges\): \$515,000/);
 const html=websiteHtml(t.info!,t.goal,dash.raised,true);assert.match(html,/\$515,000/);assert.match(html,/committed toward/);assert.doesNotMatch(html,/raised toward/);assert.match(html,/aria-label="52% of goal"/);
 const summary=fundingSummary(t);assert.deepEqual([summary.cash,summary.outstanding,summary.other,summary.total],[215000,300000,7000,522000]);
 // Planning "other" stays separate, never silently added to ledger commitments.
 assert.equal(campaignTotals(tenantToDonors(t),t.goal).committed,515000);
 const rows=runReport(DEFAULT_SETUP,ds),cols=DEFAULT_SETUP.fields.map(k=>({label:FIELDS[k].label,money:FIELDS[k].money}));
 const table={title:"Campaign Commitments",brand:clientBrand(t.info,t.name),cols,rows:rows.map(d=>DEFAULT_SETUP.fields.map(k=>FIELDS[k].get(d)))};
 const out=process.env.EVIDENCE_DIR||"/workspace/phase-1-ledger-evidence";await fs.mkdir(out,{recursive:true});
 const pdf=await pdfBlob(table);await fs.writeFile(path.join(out,"mixed-ledger.pdf"),Buffer.from(await pdf.arrayBuffer()));
 const text=await extractText(new Uint8Array(await pdf.arrayBuffer()),{mergePages:true});assert.match(text.text,/\$465,000/);assert.match(text.text,/\$165,000/);assert.match(text.text,/\$300,000/);
 const xlsx=await xlsxBlob(table),bytes=Buffer.from(await xlsx.arrayBuffer());await fs.writeFile(path.join(out,"mixed-ledger.xlsx"),bytes);
 const book=new ExcelJS.Workbook();await book.xlsx.load(bytes as never);const ws=book.worksheets[0];const monetary:number[]=[];ws.eachRow(r=>r.eachCell(c=>{if(typeof c.value==="number"&&c.numFmt.includes("$"))monetary.push(c.value)}));for(const amount of [465000,165000,300000,50000])assert.ok(monetary.includes(amount));
 // Shared legacy semantics deliberately retained: payments against a full pledge.
 const legacy=campaignByLevel(buildGiftChart(t.goal),[{id:1,cptid:1,donor_name:"Fictional",kind:"gift",amount:165000,gift_date:null},{id:2,cptid:1,donor_name:"Fictional",kind:"pledge",amount:300000,gift_date:null}]);assert.equal(legacy.raised,300000);
 const empty={...t,gifts:[],constituents:[]};assert.equal(buildDashboard(empty).raised,0);assert.equal(campaignTotals(tenantToDonors(empty),t.goal).committed,0);
 const decimals={...t,gifts:[{donor:"Fictional",kind:"gift" as const,amount:120.25,date:null},{donor:"Fictional",kind:"pledge" as const,amount:79.75,date:null}]};assert.equal(buildDashboard(decimals).raised,200);
 assert.equal(JSON.stringify(t),before,"source money/identities/manual provenance unchanged");
 await fs.writeFile(path.join(out,"campaign-page.html"),html);await fs.writeFile(path.join(out,"result.json"),JSON.stringify({passed:true,cash:215000,outstanding:300000,committed:515000,planningOtherSeparate:7000,legacyRaisedUnchanged:300000,numericMoneyCells:monetary},null,2));
 console.log("PASS Launch mixed cash+outstanding: host/adapter/chart/CAT/public HTML/actual PDF+numeric XLSX, setup other separate, legacy max unchanged, empty/decimal, immutable source");
}
main().catch(e=>{console.error(e);process.exitCode=1});
