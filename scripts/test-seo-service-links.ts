import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { ANSWERS, getAnswerBySlug } from "../lib/answers";
import sitemap from "../app/sitemap";

const answer = getAnswerBySlug("how-do-you-choose-a-capital-campaign-consulting-firm");
assert.ok(answer);
assert.equal(answer.primaryService?.href, "/services/capital-campaign");
for (const heading of ["Who will actually do the work", "What happens in the public phase"]) {
  const link: { lead: string; label: string; href: string } | undefined = answer.sections?.find(section => section.heading === heading)?.serviceLink;
  assert.equal(link?.href, "/services/capital-campaign");
  assert.match(link?.label ?? "", /capital campaign consult/);
}
const readiness = readFileSync("app/resources/campaign-readiness-assessment/page.tsx", "utf8");
const callout = readiness.slice(readiness.indexOf("<aside"), readiness.indexOf("</aside>"));
assert.match(callout, /aria-labelledby="feasibility-next-step"/);
assert.match(callout, /href="\/services\/feasibility-study"/);
assert.match(callout, /Explore our capital campaign feasibility study/);
assert.ok(readiness.indexOf("<aside") < readiness.indexOf(">Common questions<"));
assert.match(readiness, /<CampaignReadinessAssessment/);
for (const route of ["feasibility-study", "capital-campaign"]) {
  assert.ok(existsSync(`app/services/${route}/page.tsx`));
}
console.log("SEO service links: all assertions passed");

// Buying decisions belong to the service pages; definitions and fee guidance remain here.
const commissioningLinks = [
  {
    slug: "how-much-does-a-capital-campaign-consultant-cost",
    heading: "What you should get for the fee",
    href: "/services/capital-campaign",
    intent: /ready to hire counsel/,
  },
  {
    slug: "what-is-a-capital-campaign-feasibility-study",
    heading: "Why it has to be an outside consultant",
    href: "/services/feasibility-study",
    intent: /commission independent donor interviews rather than assess readiness internally/,
  },
  {
    slug: "how-much-does-a-feasibility-study-cost",
    heading: "What a study should include for that fee",
    href: "/services/feasibility-study",
    intent: /commission a study with these deliverables/,
  },
];
for (const { slug, heading, href, intent } of commissioningLinks) {
  const page = getAnswerBySlug(slug);
  assert.ok(page, slug);
  const section = page.sections?.find(item => item.heading === heading);
  assert.ok(section, heading);
  assert.equal(section.serviceLink?.href, href);
  assert.match(section.serviceLink?.lead ?? "", intent);
  assert.match(section.serviceLink?.label ?? "", /(?:campaign consulting service|capital campaign feasibility study)/);
  assert.ok((section.body?.length ?? 0) + (section.bullets?.length ?? 0) > 0);
  assert.equal(page.primaryService?.href, href);
  assert.equal(page.sections?.filter(item => item.serviceLink?.href === href).length, 1,
    `${slug}: one contextual link to the primary service, not a repeated CTA`);
}
const definition = getAnswerBySlug("what-is-a-capital-campaign-feasibility-study");
assert.match(definition?.answer[0] ?? "", /^A feasibility study is the first phase/);
assert.match(getAnswerBySlug("how-much-does-a-feasibility-study-cost")?.answer[0] ?? "",
  /\$50,000 and \$75,000/);
console.log("Campaign/feasibility commissioning links: all assertions passed");

// A shared data-file edit must not mark every educational answer as freshly changed.
const entries = sitemap();
const changedSlugs = new Set(commissioningLinks.map(({ slug }) => slug));
for (const { slug } of ANSWERS) {
  const entry = entries.find(item => item.url === `https://www.catapultfr.com/answers/${slug}`);
  assert.ok(entry, `sitemap contains ${slug}`);
  assert.ok(entry.lastModified instanceof Date);
  assert.equal(entry.lastModified.toISOString().slice(0, 10),
    slug === "is-my-nonprofit-ready-for-a-capital-campaign" ? "2026-12-30"
      : ["how-do-you-choose-a-capital-campaign-consulting-firm", "how-much-does-a-capital-campaign-consultant-cost", "what-is-a-capital-campaign-feasibility-study", "how-much-does-a-feasibility-study-cost", "biggest-capital-campaign-mistakes", "how-do-you-plan-and-conduct-a-capital-campaign", "how-long-does-a-capital-campaign-take", "what-is-the-quiet-phase-of-a-capital-campaign"].includes(slug) ? "2026-12-30"
      : "2026-10-07", slug);
}
for (const [route, date] of [
  ["/answers", "2026-12-30"],
  ["/services/capital-campaign", "2026-12-30"],
  ["/services/feasibility-study", "2026-12-30"],
]) {
  const entry = entries.find(item => item.url === `https://www.catapultfr.com${route}`);
  assert.ok(entry?.lastModified instanceof Date);
  assert.equal(entry.lastModified.toISOString().slice(0, 10), date, route);
}
console.log("Scoped answer sitemap dates: all assertions passed");

// Approved Nov 16 clarity batch: existing titles/H1s and tool behavior are preserved.
const readinessAnswer = getAnswerBySlug("is-my-nonprofit-ready-for-a-capital-campaign")!;
assert.match(readinessAnswer.answer[0], /^A capital campaign feasibility study comes first/);
assert.match(readinessAnswer.answer.join(" "), /major gift cultivation or mid-level donor engagement first/);
assert.doesNotMatch(readinessAnswer.answer.join(" "), /Donor Engagement or Legacy Call/);
assert.deepEqual(readinessAnswer.answerLinks, [
  { label: "mid-level donor engagement", href: "/services/mid-level-donor-program" },
]);
assert.equal(readinessAnswer.lastModified, "2026-12-30");
assert.deepEqual(readinessAnswer.introLinks, [
  { label: "campaign readiness assessment", href: "/resources/campaign-readiness-assessment" },
  { label: "capital campaign feasibility study", href: "/services/feasibility-study" },
]);
assert.ok(ANSWERS.filter(a => a.slug !== readinessAnswer.slug).every(a => !a.introLinks && !a.lastModified));
assert.ok(readiness.indexOf("This free self-assessment") < readiness.indexOf("<CampaignReadinessAssessment"));
assert.ok(readiness.indexOf("capital campaign feasibility study") < readiness.indexOf("<CampaignReadinessAssessment"));
const campaignSource = readFileSync("app/services/capital-campaign/page.tsx", "utf8");
assert.match(campaignSource, /title="Campaign planning, major gift coaching and public-phase calling from one accountable team\."/);
assert.match(campaignSource, /contactLabel="Discuss Campaign Support"/);
assert.match(campaignSource, /eyebrow="Capital Campaign Consulting Services"/);
const feasibilitySource = readFileSync("app/services/feasibility-study/page.tsx", "utf8");
assert.match(feasibilitySource, /Catapult conducts confidential interviews with board members, staff and top prospects/);
assert.match(feasibilitySource, /title="Test the goal before you announce it\."/);
assert.match(feasibilitySource, /eyebrow="Capital Campaign Feasibility Study"/);
console.log("Nov 16 service clarity: all assertions passed");

// Nov 30 commercial-intent batch: preserve tool and educational content.
assert.equal(readinessAnswer.primaryService?.href, "/services/feasibility-study");
assert.match(readinessAnswer.primaryService?.label ?? "", /Commission/);
assert.match(readiness, /It does not interview donors or establish how much they will give/);
assert.match(feasibilitySource, /id="commission-study"/);
assert.match(feasibilitySource, /Capital Campaign Feasibility Study Services/);
assert.match(campaignSource, /id="campaign-scope"/);
assert.match(campaignSource, /Your leaders make the major gift asks/);
for (const [source, id] of [[feasibilitySource, "commission-study"], [campaignSource, "campaign-scope"]]) {
  assert.ok(source.indexOf(`id="${id}"`) < source.indexOf("<ServiceDetail"));
  const strip = source.slice(source.indexOf(`aria-labelledby="${id}"`), source.indexOf("<ServiceDetail"));
  assert.match(strip, /href="\/contact"/);
}
const costBlog = readFileSync("app/blog/how-much-does-a-capital-campaign-cost/page.tsx", "utf8");
assert.ok(costBlog.indexOf("Catapult’s capital campaign consulting services") < costBlog.indexOf("What drives the fee"));
assert.match(costBlog, /dateModified: "2026-11-30"/);
for (const [route, date] of [["/resources/campaign-readiness-assessment", "2026-12-30"], ["/blog/how-much-does-a-capital-campaign-cost", "2026-11-30"]] as const) {
  const entry = entries.find(item => item.url === `https://www.catapultfr.com${route}`);
  assert.ok(entry?.lastModified instanceof Date);
  assert.equal(entry.lastModified.toISOString().slice(0, 10), date);
}
console.log("Nov 30 service intent and scoped dates: all assertions passed");
