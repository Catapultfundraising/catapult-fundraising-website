const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const slug = "what-to-put-in-a-campaign-solicitors-portfolio";
const page = fs.readFileSync(`app/blog/${slug}/page.tsx`, "utf8");
const expected = require("../docs/amy-portfolio-source.json");
const section = page.split("<div data-source-copy>")[1].split("</article>")[0];
const actual = [...section.matchAll(/<(P|H2|li)(?:>|><a[^>]*>)\{("(?:[^"\\]|\\.)*")\}/g)].map(m => JSON.parse(m[2]));
assert.deepEqual(actual, expected.slice(0, -1), "All 64 narrative/checklist blocks remain verbatim; Anthony approved presenting the final scheduling line as a button");
assert.equal(actual.length, 64);
assert(!page.includes("DRAFT FOR REVIEW"));
assert.equal((page.match(/>Schedule a conversation<\/a>/g)||[]).length, 1);
assert(!page.includes("Schedule a conversation with Catapult Fundraising:"));
const jeff = fs.readFileSync("app/blog/mission-before-recognition/page.tsx", "utf8");
const jeffButtonClass = jeff.match(/<a className="([^"]+)" href="https:\/\/go\.catapultfr\.com\/meetings\/jeff-grandy">/)[1];
assert(page.includes(`<a className="${jeffButtonClass}" href="https://go.catapultfr.com/meetings/anthonya">Schedule a conversation</a>`), "Use Jeff's exact gold pill button style, with Anthony's scheduling URL");
assert(page.includes('name: "Amy Wiles", jobTitle: "Chief Campaign Strategist"'));
assert(page.includes('data-article-hero className='));
assert(page.includes("sm:float-right") && page.includes("md:w-80") && page.includes("aspect-[4/3]"));
assert(page.includes('href="https://go.catapultfr.com/meetings/anthonya"'));
for (const name of ["hero-portfolio-review.jpg", "social-card.png", "relationship.png", "donor-history.png", "proposed-ask.png", "next-step.png", "donor-materials.png", "review.png", "checklist.png"]) {
  assert(fs.statSync(path.join("public/blog", slug, name)).size > 1000, `Missing/empty ${name}`);
}
assert(fs.readFileSync("lib/posts.ts","utf8").includes(`"slug": "${slug}"`));
assert.ok(fs.readFileSync("app/sitemap.ts","utf8").includes(`/blog/${slug}`));
assert.ok(fs.readFileSync("lib/public-routes.ts","utf8").includes("blogRoutes"));
console.log("PASS: 64 verbatim narrative/checklist blocks; approved scheduling button matches Jeff's exact style and Anthony URL; author, cleanup, assets, index and sitemap");
