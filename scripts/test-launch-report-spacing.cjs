// Targeted print-only regression after Launch currency-column spacing correction.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),ts=require("typescript"),{execFileSync}=require("node:child_process");
const root=process.cwd(),original=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
Module._load=function(n,p,main){if(n.startsWith("@/"))n=path.join(root,n.slice(2));return original.call(this,n,p,main);};
const {xlsxBlob}=require("../lib/demo-dashboard/export.tsx"),{clientBrand,POWERED_BY}=require("../lib/campaign-platform/onboarding.ts"),{withInfo}=require("../lib/campaign-platform/campaign-info.ts");
(async()=>{
 const out=process.env.EVIDENCE_DIR||"/workspace/report-spacing-evidence";fs.mkdirSync(out,{recursive:true});
 const logo="data:image/png;base64,"+fs.readFileSync("scripts/fixtures/campaign-onboarding-logo.png","base64");
 const brand=clientBrand(withInfo({orgName:"Example Community Center",projectName:"Room to Grow",setup:{version:1,step:6,logo,attachments:[],values:{primary:"#174D43",accent:"#B28C46",currency:"USD"}}}),"Example Community Center");
 const table={brand,title:"Gift Chart to Prospects - Review",subtitle:"Fictional data · 180 rows",cols:[{label:"Gift level",money:true},{label:"Prospect"},{label:"Stage"},{label:"Ask",money:true}],rows:Array.from({length:180},(_,i)=>[500000-i*1000,`Fictional Prospect ${i+1} - A&B`,"Cultivation",500000-i*1000])};
 const bytes=new Uint8Array(await(await xlsxBlob(table)).arrayBuffer());fs.writeFileSync(out+"/launch-multipage.xlsx",bytes);
 const ExcelJS=require("exceljs"),wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes);const ws=wb.worksheets[0];
 assert.ok(ws.getColumn(1).width>=14);assert.equal(ws.getCell(6,1).alignment.indent,1);assert.equal(ws.getCell(6,2).alignment.indent,1);assert.equal(ws.getCell(5,1).alignment.indent,1);assert.equal(ws.getCell(6,1).numFmt,'"$"#,##0');
 for(let r=0;r<180;r++)for(let c=0;c<4;c++)assert.equal(ws.getCell(r+6,c+1).value,table.rows[r][c]);
 const cad=new ExcelJS.Workbook();await cad.xlsx.load(new Uint8Array(await(await xlsxBlob({...table,brand:{...brand,currency:"CAD"},rows:[[123456,"A","B",123456]]})).arrayBuffer()));assert.equal(cad.worksheets[0].getCell(6,1).numFmt,'"$"#,##0');assert.equal(cad.worksheets[0].getCell(6,1).value,123456);
 fs.mkdirSync(out+"/printed",{recursive:true});
 execFileSync("soffice",[`-env:UserInstallation=file://${out}/office-profile`,"--headless","--convert-to","pdf","--outdir",out+"/printed",out+"/launch-multipage.xlsx"],{stdio:"pipe"});
 const {extractText}=require("unpdf"),print=await extractText(new Uint8Array(fs.readFileSync(out+"/printed/launch-multipage.pdf")),{mergePages:false});
 assert.ok(print.totalPages>2);for(const p of print.text)assert.ok(p.includes(POWERED_BY)&&p.includes("Prospect"));assert.ok(print.text.join(" ").includes("Fictional Prospect 180"));
 fs.writeFileSync(out+"/result.json",JSON.stringify({pass:true,pages:print.totalPages,firstColumnWidth:ws.getColumn(1).width,numericAndTextIndent:1,all180SourceRowsUnchanged:true,usdAndCadFormatsPreserved:true},null,2));
 console.log(`PASS targeted client-only XLSX spacing,180 exact source rows,legacy currency override ignored; dollar values/formats,actual ${print.totalPages}-page print with footer/header every page: ${out}`);
})().catch(e=>{console.error(e);process.exitCode=1});
