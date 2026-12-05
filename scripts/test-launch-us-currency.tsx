// Targeted US-only Launch regression + actual PDF/XLSX/Word/HTML artifacts; no provider calls.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import React from "react";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { extractText } from "unpdf";
import { launchMoneyText, launchMoney, LAUNCH_MONEY_FORMAT } from "../lib/campaign-platform/us-currency";
import { withInfo, generateCase, websiteHtml, generateFaq, surveyScript } from "../lib/campaign-platform/campaign-info";
import { clientBrand, setupOf, setupGiftChartRows, POWERED_BY } from "../lib/campaign-platform/onboarding";
import { NarrativeEditor } from "../components/campaign-narrative-editor";
import { CampaignOnboarding } from "../components/campaign-onboarding";
import { wordBlob } from "../components/campaign-planning";
import { pdfBlob, xlsxBlob, sheetRows, type ExportTable } from "../lib/demo-dashboard/export";
import { draftPrompt, narrativeFacts, parseNarrative } from "../lib/campaign-platform/narrative";
import { renderToStaticMarkup } from "react-dom/server";
(globalThis as unknown as { React: typeof React }).React = React;
async function main() {
 const out=process.env.EVIDENCE_DIR||"/workspace/us-currency-evidence";await fs.mkdir(out,{recursive:true});
 const examples: [string,string][]=[
  ["5,000,000 USD","$5,000,000"],["USD 5,000,000","$5,000,000"],["$5,000,000 USD","$5,000,000"],["USD $5,000,000","$5,000,000"],["$USD $5,000,000","$5,000,000"],
  ["US$500; 12.50 USD; 5 million USD.","$500; $12.50; $5 million."],["125000USD","$125000"],["USD 2.5M","$2.5M"],
  ["USD District, USDA, ABC500USD and 2027 dates","USD District, USDA, ABC500USD and 2027 dates"],
  ["USD 12,34 and 12,34 USD; 500USD@example.invalid","USD 12,34 and 12,34 USD; 500USD@example.invalid"],
  ["https://fictional.invalid/500USD?value=USD500 www.fictional.invalid/500USD mailto:500USD@example.invalid","https://fictional.invalid/500USD?value=USD500 www.fictional.invalid/500USD mailto:500USD@example.invalid"],
 ];
 for(const [raw,want]of examples){assert.equal(launchMoneyText(raw),want);assert.equal(launchMoneyText(want),want,"idempotent/no double dollar");}
 assert.equal(launchMoney(5000000),"$5,000,000");
 const oldDocument={title:"A $5,000,000 USD Campaign",sections:[{heading:"Preliminary goal: USD 5,000,000",paras:["The preliminary goal is 5,000,000 USD. Planning begins in 2027; construction timing is not approved.","An existing pledge of USD $125,000 supports this work."]}]};
 const logo="data:image/png;base64,"+await fs.readFile("scripts/fixtures/campaign-onboarding-logo.png","base64");
 const info=withInfo({orgName:"Fictional Harbor Learning Center",projectName:"A Place to Learn",need:"More reading space.",project:"Three classrooms.",extraFaqs:[{q:"What will USD 500 support?",a:"Materials costing 500 USD."}],setup:{version:1,step:5,completed:true,logo,attachments:[],values:{currency:"CAD",primary:"#174D43",accent:"#B28C46"}},caseDraft:{document:oldDocument,source:"legacy",generatedAt:"2026-11-29"},websiteDraft:{document:oldDocument,source:"legacy",generatedAt:"2026-11-29"}});
 const before=JSON.stringify(info);assert.equal(clientBrand(info,info.orgName).currency,"USD");assert.equal(setupOf(info).values.currency,"USD");assert.equal(info.setup!.values.currency,"CAD","format adapter does not mutate legacy stored settings");
 const doc=generateCase(info,5000000);assert.match(doc.sections[0].paras[0],/\$5,000,000/);assert.doesNotMatch(JSON.stringify(doc),/USD/);assert.equal(JSON.stringify(info),before,"existing saved draft preserved, no destructive rewrite");
 const editor=renderToStaticMarkup(<NarrativeEditor kind="case" info={info} goal={5000000} onInfo={()=>{}}/>);assert.ok(editor.includes("$5,000,000"));assert.ok(!editor.includes("USD"),"existing editable AI material presents dollar signs without regeneration");
 const setup=renderToStaticMarkup(<CampaignOnboarding tenant={{id:"t-currency-123",name:info.orgName,goal:5000000,createdAt:"",gifts:[],prospects:[],info}} onChange={()=>{}} onClose={()=>{}} saveStatus="Saved" onRetry={()=>{}}/>);
 assert.ok(setup.includes("U.S. dollars ($)"));assert.ok(!setup.includes("3-letter ISO")&&!setup.includes("CAD or GBP"));
 const html=websiteHtml(info,5000000,125000,true);assert.ok(html.includes("$5,000,000")&&html.includes("$125,000"));assert.doesNotMatch(html,/USD/);assert.ok(html.includes("2027"));await fs.writeFile(path.join(out,"existing-ai-website.html"),html);
 assert.doesNotMatch(JSON.stringify(generateFaq(info,5000000)),/USD/);assert.doesNotMatch(surveyScript({...info,survey:{responses:[],questions:[{id:"q1",text:"Can you give 500 USD?"}]}}),/USD/);
 const prompt=draftPrompt(narrativeFacts(info,5000000,"case"),"case");assert.match(prompt,/write monetary amounts with a \$ sign/);
 const parsed=parseNarrative(JSON.stringify({title:"Campaign",sections:[{heading:"The goal",paragraphs:[{text:"The preliminary goal is 5,000,000 USD.",factIds:["goal"]}]}]}),narrativeFacts(info,5000000,"case"));assert.equal(parsed.sections[0].paras[0],"The preliminary goal is $5,000,000.");
 const table: ExportTable={brand:{...clientBrand(info,info.orgName),currency:"CAD"},title:"Campaign commitments",subtitle:"Preliminary goal: USD 5,000,000",cols:[{label:"Prospect"},{label:"Ask",money:true},{label:"Note"}],rows:[["Fictional Prospect",125000,"Pledge of 125,000 USD."]]};
 const workbook=await xlsxBlob(table);await fs.writeFile(path.join(out,"client-commitments.xlsx"),Buffer.from(await workbook.arrayBuffer()));const wb=new ExcelJS.Workbook();await wb.xlsx.load(new Uint8Array(await workbook.arrayBuffer())as unknown as ExcelJS.Buffer);
 assert.equal(wb.worksheets[0].getCell(6,2).value,125000);assert.equal(wb.worksheets[0].getCell(6,2).numFmt,LAUNCH_MONEY_FORMAT);assert.equal(wb.worksheets[0].getCell(6,3).value,"Pledge of $125,000.");
 assert.equal(sheetRows(table).flat().filter(v=>typeof v==="string").some(v=>v.includes("USD")),false);
 const defaults=sheetRows({...table,brand:undefined});assert.ok(defaults.flat().includes("Pledge of 125,000 USD."),"generic export strings untouched");
 const plain=await xlsxBlob({...table,brand:undefined}),defaultWb=new ExcelJS.Workbook();await defaultWb.xlsx.load(new Uint8Array(await plain.arrayBuffer())as unknown as ExcelJS.Buffer);assert.ok(defaultWb.worksheets[0].getSheetValues().flat(Infinity).includes("Pledge of 125,000 USD."),"non-Launch workbook untouched");
 const {buildBrandedWorkbook}=await import("../lib/jag-brand-xlsx");const legacy=await buildBrandedWorkbook({title:"Legacy client presentation",subtitle:"Not Launch",client:"Fictional legacy",cols:[{label:"Amount",kind:"usd"}],sections:[{rows:[[125000]]}],presentation:{primary:"#174D43",accent:"#B28C46",ink:"#FFFFFF",logoSize:{width:180,height:60},currency:"CAD",attribution:POWERED_BY},extraSheets:[{name:"Other",cols:[{label:"Amount",kind:"usd"}],rows:[[125000]]}]});assert.equal(legacy.worksheets[0].getCell(6,1).numFmt,'"CAD" #,##0');assert.equal(legacy.worksheets[1].getCell(2,1).numFmt,'"CAD" #,##0',"optional Launch override does not change other presentation defaults");
 const pdf=await pdfBlob(table),pdfBytes=new Uint8Array(await pdf.arrayBuffer());await fs.writeFile(path.join(out,"client-commitments.pdf"),pdfBytes);const text=(await extractText(pdfBytes,{mergePages:true})).text;assert.match(text,/\$125,000/);assert.doesNotMatch(text,/USD|CAD/);assert.ok(text.includes(POWERED_BY));
 const chartRows=setupGiftChartRows(5000000),gift=await pdfBlob({...table,title:"Suggested Gift Chart",suggestedGiftChart:{goal:5000000,rows:chartRows},rows:chartRows.map(r=>[r.gifts??"Many",r.level??"Smaller gifts",r.value])});const giftBytes=new Uint8Array(await gift.arrayBuffer());await fs.writeFile(path.join(out,"client-gift-chart.pdf"),giftBytes);const giftText=await extractText(giftBytes,{mergePages:true});assert.equal(giftText.totalPages,2);assert.doesNotMatch(giftText.text,/USD|CAD/);assert.ok(giftText.text.includes("$5,000,000"));
 const word=await wordBlob(oldDocument.title,oldDocument.sections.map(s=>({h:s.heading,p:s.paras})),info);await fs.writeFile(path.join(out,"existing-ai-case-summary.docx"),Buffer.from(await word.arrayBuffer()));const zip=await JSZip.loadAsync(await word.arrayBuffer());const xml=await zip.file("word/document.xml")!.async("string");assert.doesNotMatch(xml,/USD/);assert.match(xml,/\$5,000,000/);assert.match(xml,/lineRule="auto"/);
 await fs.writeFile(path.join(out,"existing-ai-case-screen.html"),editor);await fs.writeFile(path.join(out,"result.json"),JSON.stringify({passed:true,textCases:examples.length,existingDraftPreserved:true,existingEditorDollarSigns:true,legacyConfigIgnoredWithoutConversion:true,numericExcelAmount:wb.worksheets[0].getCell(6,2).value,numFmt:wb.worksheets[0].getCell(6,2).numFmt,defaultExportsUntouched:true,actualPdfXlsxWordHtml:true,providerCalls:0},null,2));
 console.log("PASS Launch US-only currency: eleven normalization/idempotence/URL/email cases, existing saved AI editor/Word/HTML, locked setup, parsed future AI, actual client PDF/XLSX/two-page chart, numeric values and default exports preserved; no provider calls.");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
