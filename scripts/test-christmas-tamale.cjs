const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const slug = "christmas-tamale-fundraising-lessons";
const dir = `app/blog/${slug}`;
const article = JSON.parse(fs.readFileSync(`${dir}/article.json`, "utf8"));
const page = fs.readFileSync(`${dir}/page.tsx`, "utf8");
const source = fs.readFileSync(`scripts/fixtures/christmas-tamale-original.txt`, "utf8").trim().split(/\n\n/);
const rendered = [article.title, article.byline, ...article.intro,
  ...article.sections.flatMap(s => [s.heading,...s.paragraphs])];
assert.deepEqual(rendered,source,"Preserve Anthony's supplied Jeff Grandy manuscript verbatim");
assert.equal(article.sections.length,6);
assert.equal(article.sections.filter(s=>/^\d\. /.test(s.heading)).length,5);
assert(page.includes('name: "Jeff J. Grandy"'));
assert(page.includes('datePublished: "2026-12-12"'));
assert(page.includes("aspect-[4/3]") && page.includes("sm:float-right"));
assert(!page.includes("not a photograph of Jeff"));
assert(!page.includes("Tamale photograph used for illustration"));
assert(page.includes('href="https://go.catapultfr.com/meetings/jeff-grandy"'));
const referencePage = fs.readFileSync("app/blog/mission-before-recognition/page.tsx", "utf8");
const referenceButton = referencePage.match(/<a className="[^"]+" href="https:\/\/go\.catapultfr\.com\/meetings\/jeff-grandy">Book a 30-minute call with Jeff<\/a>/);
assert(referenceButton, "Reference booking button must exist");
assert(page.includes(referenceButton[0]), "Booking button must exactly match Mission Before Recognition");
assert(page.indexOf(referenceButton[0]) > page.indexOf("</section>)}"));
assert(page.includes("Select “30 mins” on Jeff’s calendar."));
for(const file of ["hero-tamales.jpg","social-card.png","patience.png","mission.png","team.png","return.png","personal.png"]){
 const stat=fs.statSync(path.join("public/blog",slug,file));
 assert(stat.size>10000,file+" missing or empty");
}
const posts = fs.readFileSync("lib/posts.ts","utf8");
assert(posts.includes('"slug": "christmas-tamale-fundraising-lessons",\n  "date": "2026-12-12"'));
assert.equal((posts.match(new RegExp(`"slug": "${slug}"`,"g"))||[]).length,1);
const sitemap = fs.readFileSync("app/sitemap.ts","utf8");
assert(sitemap.includes(`"/blog/${slug}": "2026-12-12"`));
assert(fs.readFileSync("lib/public-routes.ts","utf8").includes("blogRoutes"));
console.log("PASS: verbatim manuscript, Jeff byline, five lessons, metadata, hero placement, seven assets, blog index and sitemap.");
