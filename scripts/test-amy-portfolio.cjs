const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const slug = "what-to-put-in-a-campaign-solicitors-portfolio";
const page = fs.readFileSync(`app/blog/${slug}/page.tsx`, "utf8");
const expected = require("../docs/amy-portfolio-source.json");
const section = page.split("<div data-source-copy>")[1].split("</article>")[0];
const actual = [...section.matchAll(/<(P|H2|li)(?:>|><a[^>]*>)\{("(?:[^"\\]|\\.)*")\}/g)].map(m => JSON.parse(m[2]));
assert.deepEqual(actual, expected, "All 65 source blocks must remain verbatim, in order, after documented duplicate removal");
assert.equal(actual.length, 65);
assert(!page.includes("DRAFT FOR REVIEW"));
assert.equal((page.match(/Schedule a conversation with Catapult Fundraising:/g)||[]).length, 1);
assert(page.includes('name: "Amy Wiles", jobTitle: "Chief Campaign Strategist"'));
assert(page.includes('data-article-hero className='));
assert(page.includes("sm:float-right") && page.includes("md:w-80") && page.includes("aspect-[4/3]"));
assert(page.includes('href="https://go.catapultfr.com/meetings/anthonya"'));
for (const name of ["hero-portfolio-review.jpg", "social-card.png", "relationship.png", "donor-history.png", "proposed-ask.png", "next-step.png", "donor-materials.png", "review.png", "checklist.png"]) {
  assert(fs.statSync(path.join("public/blog", slug, name)).size > 1000, `Missing/empty ${name}`);
}
assert(fs.readFileSync("lib/posts.ts","utf8").includes(`"slug": "${slug}"`));
assert.equal((fs.readFileSync("app/sitemap.ts","utf8").match(new RegExp(`/blog/${slug}`, "g"))||[]).length, 2);
console.log("PASS: 65 verbatim source blocks, author/CTA, duplicate cleanup, responsive photo, 7 diagrams, social image, index and sitemap");
