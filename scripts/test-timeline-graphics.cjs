const assert=require('node:assert/strict');
const fs=require('node:fs');
const sharp=require('sharp');
(async()=>{
 const names=['phase-sequence','month-bars','feasibility-timing','readiness-only','planning-checklist','quiet-public','public-phase','stewardship'];
 const page=fs.readFileSync('app/guides/capital-campaign-timeline/page.tsx','utf8');
 for(const n of names){
  assert(page.includes(`src="${n}-v2.webp"`),`Missing new graphic: ${n}`);
  assert(!page.includes(`src="${n}.webp"`),`Stale graphic: ${n}`);
  const meta=await sharp(`public/blog/capital-campaign-timeline/${n}-v2.webp`).metadata();
  assert.equal(meta.width,1536);assert.equal(meta.height,1024);
 }
 assert(page.includes('src={`${IMG}/hero.jpg`}'),'Existing hero preserved');
 console.log('PASS: all eight versioned 3:2 graphics referenced; hero preserved');
})();
