// Review/release guards for the Jeff Grandy article. No private draft in repo.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const slug = "mission-before-recognition";
const page = fs.readFileSync(`app/blog/${slug}/page.tsx`, "utf8");
const posts = fs.readFileSync("lib/posts.ts", "utf8");
const sitemap = fs.readFileSync("app/sitemap.ts", "utf8");

assert(page.includes('const DATE = "2026-11-18"'), "Pending release date changed");
assert(page.includes('name: "Jeff Grandy"'), "Metadata must credit Jeff");
assert(page.includes("BY JEFF GRANDY, CATAPULT FUNDRAISING"), "Source byline missing");
assert(!/Anthony|Alonso/.test(page), "Wrong author");
for (const url of ["https://afpglobal.org/donor-bill-rights", "https://afpglobal.org/ethicsmain/code-ethical-standards"]) {
  assert.equal(page.split(`href="${url}"`).length - 1, 2, `Inline and further-reading link required: ${url}`);
}
for (const heading of [
  "The easy site and the right site",
  "A taller cross is always possible",
  "Relationships carry the weight when the need is urgent",
  "Recognition is the donor's call",
  "Keep the promise after the gift",
]) assert(page.includes(heading), `Missing source section: ${heading}`);
assert(posts.includes(`"slug": "${slug}"`), "Shared index entry missing");
assert.ok(sitemap.includes(`"/blog/${slug}"`), "Sitemap date required");
assert.ok(fs.readFileSync("lib/public-routes.ts", "utf8").includes("blogRoutes"), "Sitemap builds blog routes from page folders");
for (const name of ["mission-first.svg", "listen-before-asking.svg", "keep-the-promise.svg", "social-card.svg", "social-card.png"]) {
  assert(fs.statSync(path.join("public/blog", slug, name)).size > 500, `Graphic missing: ${name}`);
}
const social = fs.readFileSync(`public/blog/${slug}/social-card.svg`, "utf8");
assert(social.includes("BY JEFF GRANDY, CATAPULT FUNDRAISING"), "Social image wrong byline");
assert(!/Anthony|Alonso/i.test(social), "Social image wrong author");
assert(page.includes('href="https://go.catapultfr.com/meetings/jeff-grandy"'), "Jeff booking link missing");
assert(page.includes("Vice President for Client Development"), "Jeff title missing");
assert(page.includes("Book a 30-minute call with Jeff"), "Jeff CTA missing");
assert(page.includes("hero-building-plans.jpg"), "Photographic hero missing");
assert(page.includes("social-card-v2.png"), "Revised social image missing");
console.log("PASS: Jeff byline, release date, sections, AFP links, shared index, sitemap and graphics.");

const hero = page.match(/<figure data-article-hero[\s\S]*?<\/figure>/)?.[0];
assert(hero, "Opening hero figure required");
assert(hero.includes("hero-building-plans.jpg"), "Keep approved original picture");
assert(hero.includes("sm:float-right") && hero.includes("md:w-80"), "Desktop hero must float right at established article width");
assert(hero.includes("aspect-[4/3]") && hero.includes("radial-gradient"), "Match established hero crop and soft-edge treatment");
assert(page.indexOf("data-article-hero") < page.indexOf("<P>"), "Hero must sit beside the opening text");
assert(page.indexOf('src="mission-first.svg"') > page.indexOf('<H2>{"The easy site and the right site"}</H2>'), "Supporting diagram must not compete with opening photo");
assert(!page.includes("hero-donor-conversation-v2"), "Do not replace approved photo");
