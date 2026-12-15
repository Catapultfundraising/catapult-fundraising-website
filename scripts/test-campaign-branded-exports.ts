// Synthetic report artifacts and XML/content assertions. Run: npx tsx scripts/test-campaign-branded-exports.ts
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import React from "react";
import JSZip from "jszip";
import { pdfBlob, xlsxBlob, logoDimensions, type ExportTable } from "../lib/demo-dashboard/export";
import { wordBlob } from "../components/campaign-planning";
import { withInfo, websiteHtml } from "../lib/campaign-platform/campaign-info";
import { clientBrand, POWERED_BY } from "../lib/campaign-platform/onboarding";
(globalThis as unknown as {React:typeof React}).React=React;
async function main(){
const out=process.env.EVIDENCE_DIR || await fs.mkdtemp(path.join(os.tmpdir(),"campaign-launch-"));await fs.mkdir(out,{recursive:true});
// Exact synthetic raster with 3:1 aspect ratio; no client artwork.
const logo="data:image/png;base64,"+await fs.readFile(path.join(process.cwd(),"scripts/fixtures/campaign-onboarding-logo.png"),"base64");
assert.equal(logoDimensions(logo).width/logoDimensions(logo).height,3);
const info=withInfo({orgName:"Example Community Center",projectName:"Room to Grow",contactEmail:"contact@example.invalid",setup:{version:1,step:6,values:{primary:"#174D43",accent:"#B28C46",currency:"USD",team:"PRIVATE ROLE",studyFindings:"PRIVATE STUDY"},logo,attachments:[{id:"internal",name:"PRIVATE.pdf",type:"application/pdf",size:1,data:"data:application/pdf;base64,UA==",category:"Case",visibility:"internal"}]}});
const table:ExportTable={brand:clientBrand(info,info.orgName),title:"Gift Chart to Prospects — Review Fixture",subtitle:"Fictional data · 180 rows for pagination",cols:[{label:"Gift level",money:true},{label:"Prospect"},{label:"Stage"},{label:"Ask",money:true}],rows:Array.from({length:180},(_,i)=>[Math.max(1000,500000-i*1000),`Fictional Prospect ${i+1}`,"Cultivation",Math.max(1000,500000-i*1000)])};
const pdf=await pdfBlob(table);await fs.writeFile(path.join(out,"branded-multipage.pdf"),Buffer.from(await pdf.arrayBuffer()));
const xlsx=await xlsxBlob(table),bytes=Buffer.from(await xlsx.arrayBuffer());await fs.writeFile(path.join(out,"branded-multipage.xlsx"),bytes);const zip=await JSZip.loadAsync(bytes),sheet=await zip.file("xl/worksheets/sheet1.xml")!.async("string"),book=await zip.file("xl/workbook.xml")!.async("string");
assert.ok(sheet.includes("Powered by Catapult Launch")&&sheet.includes("catapultfr.com"));assert.ok(sheet.includes("oddFooter")&&sheet.includes("evenFooter"));assert.ok(sheet.includes('fitToWidth="1"')&&sheet.includes('fitToHeight="0"'));assert.ok(book.includes("Print_Titles"));assert.ok(Object.keys(zip.files).some(n=>n.startsWith("xl/media/")&&n.endsWith(".png")));
const docx=await wordBlob("Example Community Center — Case for Support",Array.from({length:45},(_,i)=>({h:`Section ${i+1}`,p:["Fictional donor-approved case content. This paragraph verifies the logo, color palette, page flow and permanent attribution in downloaded Word materials."]})),info);const docBytes=Buffer.from(await docx.arrayBuffer());await fs.writeFile(path.join(out,"branded-case.docx"),docBytes);const dz=await JSZip.loadAsync(docBytes);const footerName=Object.keys(dz.files).find(n=>/^word\/footer\d+\.xml$/.test(n))!;assert.ok((await dz.file(footerName)!.async("string")).includes(POWERED_BY));assert.ok(Object.keys(dz.files).some(n=>n.startsWith("word/media/")&&n.endsWith(".png")));
const html=websiteHtml(info,2_500_000,null,false);await fs.writeFile(path.join(out,"branded-campaign.html"),html);assert.ok(!html.includes("PRIVATE"));assert.ok(html.includes(POWERED_BY));console.log("PASS real branded PDF/XLSX/DOCX/HTML bytes; logos, footer XML, all-page Excel print setup, private-data exclusion; artifacts:",out);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
