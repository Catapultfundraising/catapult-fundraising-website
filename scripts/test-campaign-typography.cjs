// Focused presentation regression; actual UI/Word owners, fictional text only.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),ts=require("typescript");
const base=process.cwd(),load=Module._load;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
Module._load=function(n,p,main){if(n.startsWith("@/"))n=path.join(base,n.slice(2));return load.call(this,n,p,main)};
const {narrativeParagraphs}=require("../lib/campaign-platform/narrative-paragraphs.ts");
const React=require("react"),{renderToStaticMarkup}=require("react-dom/server"),{CampaignNarrative}=require("../components/campaign-narrative.tsx");
(async()=>{
 const source="FIRSTPARA A supplied need.\r\n \t\r\nSECONDPARA A separate thought.\nSingle deliberate line.";
 assert.deepEqual(narrativeParagraphs(source),["FIRSTPARA A supplied need.","SECONDPARA A separate thought.\nSingle deliberate line."]);
 assert.deepEqual(narrativeParagraphs("\n\n \n"),[]);assert.deepEqual(narrativeParagraphs("a\rb"),["a\nb"]);
 assert.deepEqual(narrativeParagraphs("One sentence. Two sentences."),["One sentence. Two sentences."],"sentences are not paragraph boundaries");
 const sections=[{heading:"Supplied heading",paras:[source,"[ADD: approval] <script>not markup</script>"]}],snapshot=JSON.stringify(sections);
 const html=renderToStaticMarkup(React.createElement(CampaignNarrative,{sections}));
 assert.equal((html.match(/<p /g)||[]).length,3);
 assert.match(html,/text-left/);assert.match(html,/leading-\[1\.5\]/);assert.match(html,/space-y-4/);assert.match(html,/whitespace-pre-line/);assert.match(html,/break-words/);
 assert.match(html,/&lt;script&gt;/);assert.ok(!html.includes("<script>"));assert.match(html,/text-amber-800/);assert.equal(JSON.stringify(sections),snapshot);
 const {createWordReport}=require("../lib/campaign-platform/report-word.ts"),JSZip=require("jszip");
 const report=await createWordReport({org:"Fictional Typography Fund",primary:"#0E1E31",accent:"#B28C46"});
 report.section("Fictional campaign case summary");report.paragraph(source);
 const blob=await report.blob("Fictional paragraph proof"),zip=await JSZip.loadAsync(await blob.arrayBuffer()),xml=await zip.file("word/document.xml").async("string");
 const paragraphs=xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g);
 const first=paragraphs.find(p=>p.includes("FIRSTPARA")),second=paragraphs.find(p=>p.includes("SECONDPARA"));
 assert.ok(first&&second);assert.notEqual(first,second,"blank line must produce actual distinct Word paragraphs");
 for(const p of [first,second]){assert.match(p,/<w:jc w:val="left"/);assert.match(p,/w:line="360"/);assert.match(p,/w:lineRule="auto"/);}
 assert.match(second,/<w:br\/>/,"single intentional line break retained");
 assert.ok((await zip.file("word/footer1.xml").async("string")).includes("Powered by Catapult Launch"));
 console.log("PASS paragraph boundaries/CRLF/single-line retention/empty/escaping/source immutability; actual shared viewer and actual Word paragraphs/left alignment/1.5 auto spacing/permanent footer.");
})().catch(e=>{console.error(e);process.exitCode=1});
