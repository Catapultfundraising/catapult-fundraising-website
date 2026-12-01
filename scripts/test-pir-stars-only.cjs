// Synthetic-only regression of both real star components and the individual POST renderer.
// No profile storage, CRM, paid providers or deployed endpoints are used.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module'), ts = require('typescript');
const React = require('react');
for (const ext of ['.ts', '.tsx']) require.extensions[ext] = (m, f) => {
  let source = fs.readFileSync(f, 'utf8');
  // Test-local access only: Next route exports remain unchanged in production.
  if (f.endsWith('/app/api/research-pdf/route.tsx')) source += '\nexport { StarRating as testStarRating, dsRatingToStars as testRatingToStars };';
  m._compile(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText, f);
};
const load = Module._load;
Module._load = function(n, p, main) {
  return load.call(this, n.startsWith('@/') ? path.join(process.cwd(), n.slice(2)) : n, p, main);
};
const route = require('../app/api/research-pdf/route.tsx');
const kit = require('../lib/profile-pdf-kit.tsx');
const cases = [['1-1',5],['1-2',4],['1-3',3],['1-4',2],['1-5',1],['2',1],['3',0],['DS 1-1',5],['ds1-2',4],['  DS 1 - 3  ',3],['DS9-9',null],['Unrecognized rating',null],['',null],[undefined,null],['   ',null]];
function inspect(node, result = {filled:0, outlined:0, text:[]}) {
  if (node == null || typeof node === 'boolean') return result;
  if (Array.isArray(node)) { node.forEach(n=>inspect(n,result)); return result; }
  if (typeof node !== 'object') { result.text.push(String(node)); return result; }
  if (typeof node.type === 'function') return inspect(node.type(node.props),result);
  if (node.type === 'POLYGON') {
    if (node.props.fill === 'none') result.outlined++; else result.filled++;
  }
  inspect(node.props?.children,result); return result;
}
async function pdfText(bytes) {
  const {getDocumentProxy} = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(bytes)); let text='';
  for(let n=1;n<=pdf.numPages;n++) text += (await (await pdf.getPage(n)).getTextContent()).items.map(i=>i.str || '').join(' ');
  await pdf.cleanup(); return text;
}
(async()=>{
  for(const [owner,component,mapping] of [['individual',route.testStarRating,route.testRatingToStars],['shared',kit.StarRating,kit.dsRatingToStars]]) {
    for(const [raw,expected] of cases) {
      assert.equal(mapping(raw),expected,`${owner}: unchanged mapping ${raw}`);
      const tree = inspect(component({rawValue:raw}));
      assert.equal(tree.filled,expected ?? 0,`${owner}: filled stars ${raw}`);
      assert.equal(tree.outlined,expected === null ? 0 : 5-expected,`${owner}: outlined stars ${raw}`);
      assert.deepEqual(tree.text,[],`${owner}: rating renders stars only, never raw text (${raw})`);
    }
  }
  console.log(`PASS both real components: ${cases.length} cases each; exact mapping, filled/outline counts, no raw text`);
  for(const raw of ['1-1','DS 1-2','3','DS9-9','']) {
    const fixture = {name:'Fictional Stars QA',wealthRating:raw,givingCapacity:'$25,000',additionalInformation:'SYNTHETIC_PROFILE_SENTINEL'};
    const original = JSON.stringify(fixture);
    const response = await route.POST({json:async()=>fixture});
    assert.equal(response.status,200); assert.match(response.headers.get('content-type'),/application\/pdf/);
    const bytes = Buffer.from(await response.arrayBuffer());
    const text = await pdfText(bytes);
    assert.ok(text.includes('Fictional Stars QA')); assert.ok(text.includes('$25,000'));
    assert.ok(text.includes('SYNTHETIC_PROFILE_SENTINEL'));
    if (raw && raw !== '3') assert.ok(!text.includes(raw),`real POST PDF leaked ${raw}`);
    // DS3 must have zero filled stars, not a printed numeric code.
    if(raw === '3') assert.ok(!text.split(/\s+/).includes('3'),'real POST PDF leaked tier 3');
    assert.equal(JSON.stringify(fixture),original,'render must not mutate source data');
    if(process.env.PIR_STARS_PROOF_DIR) { fs.mkdirSync(process.env.PIR_STARS_PROOF_DIR,{recursive:true}); fs.writeFileSync(path.join(process.env.PIR_STARS_PROOF_DIR,`individual-${raw.replace(/[^a-z0-9]/gi,'') || 'blank'}.pdf`),bytes); }
    console.log(`PASS real POST PDF: ${JSON.stringify(raw)}; no raw rating, other content/data preserved`);
  }
  const {renderToBuffer,Document,Page} = await import('@react-pdf/renderer');
  const bytes = await renderToBuffer(React.createElement(Document,null,React.createElement(Page,null,cases.map(([raw],i)=>React.createElement(kit.StarRating,{key:i,rawValue:raw})))));
  assert.equal((await pdfText(bytes)).trim(),'','shared kit PDF contains only vector stars');
  console.log('PASS shared kit actual PDF: all rating cases rendered, no raw text');
})().catch(e=>{console.error(e);process.exitCode=1;});
