// Focused final print owner proof. Fictional data, no AI/provider calls.
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import React from "react";
import { extractText } from "unpdf";
import { withInfo } from "../lib/campaign-platform/campaign-info";
import { campaignKit, recordKitVersion } from "../lib/campaign-platform/campaign-kit";
import { kitPdfBlob } from "../lib/campaign-platform/kit-pdf";
import { tenantToDonors } from "../lib/campaign-platform/adapter";
import type { TenantRecord } from "../lib/campaign-platform/tenant";
(globalThis as unknown as { React: typeof React }).React=React;
async function main(){
 const out="/workspace/phase-2-kit-final-print";await fs.mkdir(out,{recursive:true});
 const logo="data:image/png;base64,"+await fs.readFile("scripts/fixtures/campaign-onboarding-logo.png","base64");
 let info=withInfo({orgName:"Fictional Learning and Community Center",projectName:"Room to Learn",mission:"Our supplied mission supports local learning.",need:"Families need more room for learning.",story:"Our center opened in 2014.",project:"The campaign will renovate learning rooms.",location:"Fictional City, NV",founded:"2014",timeline:"Dates under review",budget:[{label:"Renovation",amount:2500000}],impact:["180 students served in 2025."],leadership:[{name:"Fictional Chair",role:"Board chair",bio:"Supplied biography."}],contactName:"Fictional Contact",contactEmail:"campaign@example.invalid",facts:["180 students served in 2025."],docs:[{name:"private",text:"PRIVATE48271"}],setup:{version:1,step:6,values:{primary:"#174D43",accent:"#B28C46",goalStatus:"preliminary"},attachments:[],logo},caseDraft:{document:{title:"A deliberately edited case for the Fictional Learning and Community Center",sections:[{heading:"Why this matters",paras:Array.from({length:14},(_,i)=>`Manual paragraph ${i+1}. The center's campaign information belongs in this saved case. Staff have deliberately edited this narrative, and it must remain intact when financial goals or approved facts change. This paragraph is fictional and is used only to test the full printable campaign kit.`)}]},source:"old supplied source",generatedAt:""}});
 info=recordKitVersion(info,2500000,"First board packet review","v1","2026-11-30T02:04:53.194Z");
 info={...info,kit:{...info.kit!,actions:[{id:"a",title:"Review the revised case with the board",owner:"Fictional Campaign Chair",due:"2027-01-15",status:"in_progress",notes:"Fictional internal review, no external publication."}]}};
 const t:TenantRecord={id:"fictional-kit",name:info.orgName,goal:2500000,createdAt:"",info,prospects:[],constituents:[{cptid:100001,recordKey:"a",name:"Fictional Committed Donor",state:"NV",given:300000},{cptid:100002,recordKey:"b",name:"Fictional Open Prospect",state:"NV",given:0}],edits:{b:{ask:100000}},gifts:[{donor:"Fictional Committed Donor",kind:"gift",amount:100000,date:null,origin:"manual"},{donor:"Fictional Committed Donor",kind:"pledge",amount:200000,date:null,origin:"manual"}]};
 const kit=campaignKit(info,t.goal,tenantToDonors(t));
 for(const edition of ["board","case","faq"] as const){
  const bytes=new Uint8Array(await(await kitPdfBlob(info,kit,edition)).arrayBuffer());await fs.writeFile(`${out}/final-${edition}.pdf`,bytes);
  const text=await extractText(bytes,{mergePages:false});assert.ok(text.text.every(p=>p.includes("Powered by Catapult Launch")&&p.includes("catapultfr.com")));assert.ok(!text.text.join(" ").includes("48271"));
  if(edition==="board"){assert.ok(text.text.some(p=>p.includes("Remaining-slot coverage")&&p.includes("$1,000")&&p.includes("REMAINING GAP")));assert.ok(text.text.join(" ").includes("$300,000"));for(let i=1;i<=14;i++)assert.ok(text.text.join(" ").includes(`Manual paragraph ${i}.`));}
  console.log(`PASS final ${edition} PDF ${text.totalPages}pages, attribution/private-boundary/complete-source-prose`);
 }
}
void main();
