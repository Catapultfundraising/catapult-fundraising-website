// Actual shared Word owner: fictional long title,180x54px logo, XML rules and rendered PDF proof.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),Module=require("node:module"),ts=require("typescript"),{execFileSync}=require("node:child_process");
const root=process.cwd(),original=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
Module._load=function(n,p,main){
 if(n==="server-only")return{};
 if(n==="@/lib/demo-dashboard/export")return require("../lib/campaign-platform/report-brand.ts");
 if(n==="@/lib/campaign-platform/client-access")return {authorizeCampaignDownload:async()=>async()=>{}};
 if(n.startsWith("@/"))n=path.join(root,n.slice(2));
 return original.call(this,n,p,main);
};
(async()=>{
 const out=process.env.EVIDENCE_DIR||"/workspace/word-layout-evidence";fs.mkdirSync(out,{recursive:true});
 const sharp=require("sharp"),JSZip=require("jszip"),{JSDOM}=require("jsdom");
 const logo=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="180"><rect width="600" height="180" fill="white"/><rect x="10" y="10" width="32" height="160" fill="#174f49"/><rect x="55" y="70" width="25" height="100" fill="#bc9b5d"/><text x="105" y="80" font-size="35" font-family="sans-serif" fill="#174f49">FICTIONAL HARBOR</text><text x="105" y="130" font-size="24" font-family="sans-serif" fill="#174f49">LEARNING CENTER</text></svg>')).png().toBuffer();
 const {withInfo}=require("../lib/campaign-platform/campaign-info.ts");
 const info=withInfo({orgName:"Fictional Harbor Learning Center",projectName:"A Place to Learn",setup:{version:1,step:0,completed:true,logo:"data:image/png;base64,"+logo.toString("base64"),values:{},attachments:[]}});
 const {wordBlob}=require("../components/campaign-planning.tsx");
 const title="A Place to Learn: A Campaign for Fictional Harbor Learning Center";
 const blocks=[{h:"A welcoming place for local families",p:["Founded in 2014, Fictional Harbor Learning Center offers reading programs for local families. In 2025, the center served 180 students.","This editable fictional paragraph remains separate from the report heading. Review every claim before sharing."]},{h:"The proposed campaign",p:["The preliminary campaign goal is USD 5,000,000. The proposed work includes three classrooms and an accessible entrance. Construction timing has not been approved."]}];
 const blob=await wordBlob(title,blocks,info),bytes=Buffer.from(await blob.arrayBuffer());
 const file=path.join(out,"long-title-case-summary.docx");fs.writeFileSync(file,bytes);
 const zip=await JSZip.loadAsync(bytes),xml=await zip.file("word/document.xml").async("string"),styles=await zip.file("word/styles.xml").async("string");
 const dom=new JSDOM(xml,{contentType:"text/xml"}).window.document,ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
 const paras=Array.from(dom.getElementsByTagNameNS(ns,"body")[0].children).filter(n=>n.localName==="p");
 const attr=(n,key)=>n.getAttributeNS(ns,key);
 for(const para of paras){const spacing=para.getElementsByTagNameNS(ns,"spacing")[0];assert.ok(spacing,"each output paragraph has explicit spacing");assert.equal(attr(spacing,"lineRule"),"auto");}
 assert.doesNotMatch(styles.match(/<w:pPrDefault>[\s\S]*?<\/w:pPrDefault>/)[0],/w:line=/);
 const extent=dom.getElementsByTagName("wp:extent")[0];assert.ok(extent,"actual logo embedded");
 assert.equal(Number(extent.getAttribute("cx"))/9525,180);assert.equal(Number(extent.getAttribute("cy"))/9525,54);
 const titleP=paras.find(p=>p.textContent===title);assert.equal(attr(titleP.getElementsByTagNameNS(ns,"spacing")[0],"line"),"276");
 const bodyP=paras.find(p=>p.textContent===blocks[0].p[0]);assert.equal(attr(bodyP.getElementsByTagNameNS(ns,"spacing")[0],"line"),"320");
 execFileSync("libreoffice",["-env:UserInstallation=file://"+out+"/lo-profile","--headless","--convert-to","pdf","--outdir",out,file],{timeout:120000});
 fs.rmSync(path.join(out,"lo-profile"),{recursive:true,force:true});
 execFileSync("pdftoppm",["-scale-to","1500","-png",path.join(out,"long-title-case-summary.pdf"),path.join(out,"word")],{timeout:120000});
 execFileSync("pdftotext",[path.join(out,"long-title-case-summary.pdf"),path.join(out,"word.txt")],{timeout:30000});
 const text=fs.readFileSync(path.join(out,"word.txt"),"utf8");assert.match(text,/Fictional Harbor Learning Center/);assert.match(text,/Powered by Catapult Launch/);
 const result={passed:true,source:"actual exported wordBlob owner, not generated replacement",title,logo:{width:180,height:54},checks:["all paragraphs explicit automatic line rule","no inherited default fixed line height","title276auto","body320auto preserved","logo exact aspect","actual Word rendered to PDF/PNG","permanent attribution"]};fs.writeFileSync(path.join(out,"result.json"),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
})().catch(e=>{console.error(e);process.exitCode=1;});
