const assert = require("node:assert/strict");
const fs = require("node:fs");
const slug = "2027-capital-campaign-goal-achievable";
const page = fs.readFileSync(`app/blog/${slug}/page.tsx`, "utf8");
const posts = fs.readFileSync("lib/posts.ts", "utf8");
const sitemap = fs.readFileSync("app/sitemap.ts", "utf8");
assert.equal((posts.match(new RegExp(`"slug": "${slug}"`, "g")) || []).length, 1);
assert.ok(sitemap.includes(`/blog/${slug}`));
assert.ok(fs.readFileSync("lib/public-routes.ts", "utf8").includes("blogRoutes"));
for (const name of ["need", "prospects", "tax", "study", "board"]) {
  assert.ok(page.includes(`/${name}.webp`));
  assert.ok(fs.statSync(`public/blog/${slug}/${name}.webp`).size > 10000);
}
assert.equal((page.match(/<H2>[1-5]\./g) || []).length, 5);
assert.equal((page.match(/<li>/g) || []).length, 9); // five study findings + four source entries
for (const copy of ["76.4%", "2.9%", "6.6%", "1.6%", "0.5%", "$20,000", "January 20, 2027", "11:30 a.m. PT", "not cash available today", "President &amp; CEO", "aspect-[4/3]"]) assert.ok(page.includes(copy), copy);
for (const href of ["/webinars", "/resources/campaign-readiness-assessment", "/contact"]) assert.ok(page.includes(`href="${href}"`));
for (const asset of ["hero-summit-v2.jpg", "social-card-v2.png"]) assert.ok(fs.statSync(`public/blog/${slug}/${asset}`).size > 10000);
assert.ok(!page.includes("irrevocable commitment"));
assert.ok(!page.includes("all charitable dollars"));
assert.ok(!page.includes("\u2014"));
console.log("PASS: article metadata, five sections and assets, links, unique listing, sitemap, tax safeguards");

assert.ok(!page.includes("hero-planning.jpg"));
assert.ok(page.includes("mountain summit at sunrise"));

const entry = posts.slice(posts.indexOf(`"slug": "${slug}"`), posts.indexOf("\n},", posts.indexOf(`"slug": "${slug}"`)));
assert.ok(entry.includes("hero-summit-v2.jpg"), "listing uses approved summit hero");
assert.ok(!entry.includes("hero-planning.jpg"), "old planning hero absent from listing");
assert.ok(entry.includes("mountain summit at sunrise"), "listing alt matches hero");
assert.ok(entry.includes('"date": "2026-12-11"'), "actual publication date");
assert.ok(page.includes('datePublished: "2026-12-11"'));
assert.ok(sitemap.includes('"/blog/2027-capital-campaign-goal-achievable": "2026-12-30"'));
console.log("PASS: approved listing hero, alt and actual publication date");
