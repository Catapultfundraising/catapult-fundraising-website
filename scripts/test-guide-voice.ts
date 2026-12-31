import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { comingNextGuide, guideIsLive, nextGuide } from "../lib/guides";

const beforeCase = new Date("2026-12-31T08:00:00.000Z");
const caseLive = new Date("2027-01-13T08:00:00.000Z");
const budgetLive = new Date("2027-02-10T08:00:00.000Z");

const timelineNext = nextGuide("capital-campaign-timeline");
assert.equal(timelineNext?.title, "How to Write a Capital Campaign Case for Support");
assert.equal(timelineNext?.date, "2027-01-13");
assert.equal(guideIsLive(timelineNext!, beforeCase), false);
assert.equal(guideIsLive(timelineNext!, caseLive), true);

const caseNext = nextGuide("capital-campaign-case-for-support");
assert.equal(caseNext?.title, "How to Budget a Capital Campaign");
assert.equal(caseNext?.date, "2027-02-10");
assert.equal(guideIsLive(caseNext!, caseLive), false);
assert.equal(guideIsLive(caseNext!, budgetLive), true);

const budgetNext = nextGuide("capital-campaign-budget");
assert.equal(budgetNext?.title, "How to Build a Capital Campaign Gift Range Chart");
assert.equal(budgetNext?.date, "2027-03-10");
assert.equal(
  budgetNext?.tease,
  "How many gifts, at what levels, from how many prospects, and why the chart has to come from real names, not a formula.",
);
assert.equal(guideIsLive(budgetNext!, new Date("2027-03-10T08:00:00.000Z")), false);

assert.equal(comingNextGuide(beforeCase)?.slug, "capital-campaign-case-for-support");
assert.match(readFileSync("app/page.tsx", "utf8"), /HomeGuidesComingNext/);
assert.match(readFileSync("components/guide-next.tsx", "utf8"), /comingNextGuide/);
assert.equal(readFileSync("app/page.tsx", "utf8").includes("/guides/capital-campaign-case-for-support"), false);
assert.equal(comingNextGuide(caseLive)?.slug, "capital-campaign-budget");
assert.equal(comingNextGuide(budgetLive)?.slug, "capital-campaign-gift-range-chart");

const files = [
  "app/guides/page.tsx",
  "app/guides/capital-campaign-timeline/page.tsx",
  "app/guides/capital-campaign-case-for-support/page.tsx",
  "app/guides/capital-campaign-budget/page.tsx",
];

const firstPerson = /(?:^|[^A-Za-z])(?:I|I'm|I've|I'd|I'll|my|My|me)(?:[^A-Za-z]|$)/;
for (const file of files) {
  const source = readFileSync(file, "utf8")
    .replace(/is-my-nonprofit-ready-for-a-capital-campaign/g, "")
    .replace(/href="[^"]*"/g, "");
  const match = source.match(firstPerson);
  assert.equal(match, null, `${file} still has first-person copy: ${match?.[0]}`);
  assert.equal(source.includes("Anthony R. Alonso"), false, `${file} still names Anthony`);
  assert.equal(source.includes("President & CEO"), false, `${file} still has a personal title`);
}

for (const file of files.slice(1)) {
  const source = readFileSync(file, "utf8");
  assert.match(source, /BY CATAPULT FUNDRAISING/);
  assert.match(source, /"@type": "Organization", name: "Catapult Fundraising"/);
}

console.log("PASS: guides use company voice, and each tease stays unlinked until that guide is live");
