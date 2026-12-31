import { notFound } from "next/navigation";
import { isPostPublished } from "@/lib/post-publish";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";
import { RelatedReading } from "@/components/related-reading";
import {
  BlogArticleByline,
  BlogArticleChecklist,
  BlogArticleClear,
  BlogArticleConversation,
  BlogArticleFaqs,
  BlogArticleH2,
  BlogArticleHero,
  BlogArticleInfographicCard,
  BlogArticleLink,
  BlogArticleP,
  BlogArticleQ,
} from "@/components/blog-article";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "capital-campaign-budget";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "How to budget a capital campaign";
const SUBTITLE = "Cost categories, timing, and what belongs in the plan";
const DESCRIPTION =
  "How to budget a capital campaign: feasibility study, counsel, staff, materials, events, donor software, and stewardship, timed across the campaign phases.";
const DATE = "2027-02-10";

export const revalidate = 3600;
const AUTHOR = "Anthony R. Alonso";

export function generateMetadata() {
  if (!isPostPublished(DATE)) notFound();
  return {
  title: { absolute: "How to Budget a Capital Campaign | Catapult" },
  description: DESCRIPTION,
  keywords: [
    "capital campaign budget",
    "capital campaign cost",
    "campaign budget categories",
    "feasibility study cost",
    "capital campaign consultant cost",
  ],
  alternates: { canonical: `/blog/${SLUG}` },
  authors: [{ name: AUTHOR }],
  openGraph: {
    type: "article",
    title: HEADLINE,
    description: DESCRIPTION,
    url: `${SITE_URL}/blog/${SLUG}`,
    publishedTime: DATE,
    modifiedTime: DATE,
    authors: [AUTHOR],
    images: [{ url: `${SITE_URL}${IMG}/hero.jpg`, width: 1152, height: 864, alt: "A calculator, a blank budget sheet, a pencil, a coffee cup, and a navy notebook on a planning table" }],
  },
  twitter: {
    card: "summary_large_image",
    title: HEADLINE,
    description: DESCRIPTION,
    images: [`${SITE_URL}${IMG}/hero.jpg`],
  },
  };
}

const FAQS = [
  {
    question: "What costs belong in a capital campaign budget?",
    answer:
      "A working campaign budget usually includes the feasibility study, campaign counsel, staff time, materials, events, donor software, public-phase calling if it is not already in the counsel scope, and stewardship through pledge fulfillment. The project construction budget is a separate document.",
  },
  {
    question: "How much of the campaign goal should the budget be?",
    answer:
      "I tell boards to plan on roughly 5 to 10 percent of the goal for capital campaign costs. The share depends on scope, staffing, and whether the public phase is included. That is a planning figure I use with clients, not a Catapult fee and not a quote.",
  },
  {
    question: "When do campaign costs start?",
    answer:
      "The feasibility study comes first, so study costs come first. After the study is delivered, a readiness phase is budgeted only if the study recommends it. Planning, quiet-phase counsel, materials, and later public-phase and stewardship costs follow that sequence.",
  },
  {
    question: "Should consultant fees be a percentage of dollars raised?",
    answer:
      "No. Reputable firms work on a fixed monthly retainer or a project fee. Percentage-based compensation is prohibited by the Association of Fundraising Professionals Code of Ethical Standards. Ask for a customized proposal after a conversation about goal, timeline, and scope.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "BlogPosting",
      headline: HEADLINE,
      alternativeHeadline: SUBTITLE,
      description: DESCRIPTION,
      datePublished: DATE,
      dateModified: DATE,
      image: `${SITE_URL}${IMG}/hero.jpg`,
      author: {
        "@type": "Person",
        name: AUTHOR,
        jobTitle: "President & CEO",
        url: `${SITE_URL}/our-team`,
        worksFor: { "@id": `${SITE_URL}/#organization` },
      },
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: `${SITE_URL}/blog/${SLUG}`,
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQS.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ],
};

export default function CampaignBudgetGuide() {
  if (!isPostPublished(DATE)) notFound();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero eyebrow="Insights" title={HEADLINE} description={SUBTITLE} />
      <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
        <BlogArticleByline date={DATE} dateLabel="February 10, 2027" readTime="9 min read" />
        <BlogArticleHero
          src={`${IMG}/hero.jpg`}
          alt="A calculator, a blank budget sheet, a pencil, a coffee cup, and a navy notebook on a planning table"
        />
        <BlogArticleP>
          Boards often ask me what a capital campaign costs before they have agreed on the project, the prospect list, or whether the goal is real. I understand the question. A campaign is a multi-year operating effort, and it needs a budget of its own. That budget is not the construction budget, and it is not a percentage of gifts.
        </BlogArticleP>
        <BlogArticleP>
          The feasibility study comes first. After the study is delivered, its findings decide whether a campaign readiness phase is needed. Campaign planning, the quiet phase, the public phase, and stewardship follow. If you want consultant-fee structure on its own, read{" "}
          <BlogArticleLink href="/blog/how-much-does-a-capital-campaign-cost">how much a capital campaign costs</BlogArticleLink>{" "}
          and{" "}
          <BlogArticleLink href="/answers/how-much-does-a-capital-campaign-consultant-cost">what a capital campaign consultant costs</BlogArticleLink>. This guide is the campaign budget around those fees.
        </BlogArticleP>
        <BlogArticleQ>Budget the study first. Do not lock a three-year campaign budget against a goal the study has not tested.</BlogArticleQ>
        <BlogArticleClear />

        <BlogArticleH2>Keep the campaign budget separate from the project budget</BlogArticleH2>
        <BlogArticleInfographicCard
          eyebrow="Two budgets"
          title="Do not mix these numbers"
          items={[
            "Project budget: building, endowment target, or program cost.",
            "Campaign budget: the cost of raising the goal.",
            "Feasibility study: the first campaign cost, before a public goal.",
            "Counsel and staffing: priced after scope is known.",
          ]}
        />
        <BlogArticleP>
          The project budget answers what the work will cost to complete. The campaign budget answers what it will cost to raise that money: interviews, counsel, staff, materials, events, software, calling, and stewardship. Mixing the two is how boards treat a construction estimate as a fundraising plan.
        </BlogArticleP>
        <BlogArticleP>
          When I present a feasibility study report, I tell the board that the campaign costs come out of what the campaign raises. So when you determine the campaign goal, you want to think about what the campaign budget is going to be. The campaign budget has to cover the solicitation materials, a campaign coordinator if you need one, and counsel.
        </BlogArticleP>
        <BlogArticleP>
          A well-run feasibility study generally ranges between $50,000 and $75,000, depending on interview volume, travel, and geography. That figure is already published on our study pages. See{" "}
          <BlogArticleLink href="/answers/how-much-does-a-feasibility-study-cost">how much a feasibility study costs</BlogArticleLink>.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>Cost categories to put on the page</BlogArticleH2>
        <BlogArticleChecklist
          items={[
            "Feasibility study: confidential interviews, travel, and the written report. This comes first.",
            "Campaign counsel: planning, quiet-phase strategy, and committee coaching, scoped in a proposal rather than a published rate card.",
            "Staff: campaign manager time, gift processing, and the people who keep pledges and acknowledgements moving.",
          ]}
        />
        <BlogArticleP>
          When an organization has no development team, I recommend hiring a campaign coordinator. Someone has to work the campaign day to day: tracking donors, tracking visits, tracking solicitors, and recording pledge commitments as they come in. The executive director or pastor can’t do that on top of everything else. You might start part-time and move to full-time, but you will need that support, and it belongs in the campaign budget.
        </BlogArticleP>
        <BlogArticleP>
          There is a separate budget for campaign expenses, and counsel’s contract is charged to it, because it isn’t an annual or ongoing expense. The same can be true of new staff. I tell organizations the campaign budget can shoulder new salaries on a step-down basis. In year one, perhaps all of the salary is charged to the campaign, and in year two it might be mostly campaign and partly operations. The point is to help the board understand and accept that the salary line will grow, because we want to keep good people after the campaign ends.
        </BlogArticleP>
        <BlogArticleChecklist
          items={[
            "Materials: the case, solicitor materials, and later public-phase pieces. Design should follow a tested case.",
            "Events: cultivation gatherings that support asks. They are not a substitute for solicitations.",
            "Donor software: the records, pledge schedules, and reporting the board will actually use.",
            "Public-phase calling: staffed outreach after the quiet-phase threshold, if it is not already in the counsel scope.",
            "Stewardship: recognition, reporting, and pledge fulfillment over the years after the goal is pledged.",
          ]}
        />
        <BlogArticleP>
          I do not publish Catapult fees here. Counsel is priced in a customized proposal after a conversation about goal, timeline, and scope. Reputable firms work on a retainer or a project fee. Percentage-based compensation is not an ethical fee structure.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>Budgeting as a share of the goal</BlogArticleH2>
        <BlogArticleP>
          I tell boards to plan on roughly 5 to 10 percent of the goal for capital campaign costs. The share depends on campaign size, geography, staffing, and whether the public phase is included. That is what I tell clients, not a Catapult fee, a bid, or a promise.
        </BlogArticleP>
        <BlogArticleP>
          Smaller goals can look expensive as a percentage because some costs do not shrink in proportion. Larger goals can absorb a full team more easily and still land in a lower share. The useful question is whether each line is required for this campaign, not whether the total matches a slogan.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>When the costs land</BlogArticleH2>
        <BlogArticleInfographicCard
          eyebrow="Timing"
          title="Costs follow the phases"
          items={[
            "First: feasibility study.",
            "Only if recommended: readiness work.",
            "Then: planning, materials, committee training.",
            "Quiet phase: counsel, staff, cultivation.",
            "Public phase and stewardship after the threshold.",
          ]}
        />
        <BlogArticleP>
          Study costs land first, typically across about three months of interviews plus up to four weeks for the report. Larger multi-market studies can run closer to five months. Do not spend the materials budget as if the case were already tested.
        </BlogArticleP>
        <BlogArticleP>
          After the report, budget a readiness phase only if the study recommends it. The free{" "}
          <BlogArticleLink href="/resources/campaign-readiness-assessment">Campaign Readiness Assessment</BlogArticleLink>{" "}
          is a self-check, not that phase. Planning then runs 3 to 6 months: gift chart, materials, and committee training. The quiet phase, typically 24 to 36 months, carries counsel, staff, and cultivation costs. Public-phase calling and stewardship follow the 70 to 80 percent threshold. See the{" "}
          <BlogArticleLink href="/blog/capital-campaign-timeline">capital campaign timeline</BlogArticleLink>.
        </BlogArticleP>
        <BlogArticleP>
          Pledge fulfillment is part of the budget even after the goal is announced. Campaign gifts are often pledged over 3 to 5 years. A pledged goal is not cash in hand, and stewardship is not leftover money.
        </BlogArticleP>
        <BlogArticleP>
          I always like to be honest with clients, even when my sales team thinks I say too much. I tell them they probably won’t start seeing campaign revenue come in for 12 to 14 months. There is other work to do in the meantime, and now and then a campaign gets lucky early with a major gift. But the real question is how the campaign is funded until those dollars come in. I never like to set unrealistic expectations.
        </BlogArticleP>
        <BlogArticleP>
          When an organization is cash-strapped but ready to begin, one option is to ask a committed donor to fund the first several months of campaign costs. We’ve seen that work in other campaigns, sometimes with the donor funding a few months at a time because they want to see progress. That’s okay. It lets the work start without waiting for campaign gifts to arrive.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>A campaign budget checklist</BlogArticleH2>
        <BlogArticleChecklist
          items={[
            "Separate the project budget from the campaign budget before the board votes on either.",
            "Put the feasibility study first, and do not announce a goal to justify skipping it.",
            "Ask counsel for a retainer or project fee, not a percentage of dollars raised.",
            "Hold materials and event spending until the study has tested the draft case.",
            "Budget readiness work only if the study recommends it.",
            "Include staff time, donor software, and pledge processing, not only consultant invoices.",
            "Carry public-phase calling and multi-year stewardship in the same budget the board approved.",
            "Use the gift chart calculator to see the gift math, then let the study test whether named prospects can fill it.",
          ]}
        />
        <BlogArticleP>
          The chart itself is on the{" "}
          <BlogArticleLink href="/resources/gift-chart-calculator">gift chart calculator</BlogArticleLink>. Counsel scope is on the{" "}
          <BlogArticleLink href="/services/capital-campaign">capital campaign consulting</BlogArticleLink> page.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleFaqs heading="Questions about a capital campaign budget" faqs={FAQS} />
        <BlogArticleConversation
          heading="Talk through the campaign budget"
          body="Tell us the project cost, the goal you are considering, and which phases you expect to staff. We will help you see which costs belong before a public number is set."
        />
      </article>
      <RelatedReading
        heading="Pages that belong next to a campaign budget."
        postSlugs={[
          "how-much-does-a-capital-campaign-cost",
          "capital-campaign-timeline",
          "why-a-feasibility-study-matters-before-a-capital-campaign",
        ]}
        answerSlugs={[
          "how-much-does-a-capital-campaign-consultant-cost",
          "how-much-does-a-feasibility-study-cost",
          "how-do-you-plan-and-conduct-a-capital-campaign",
        ]}
      />
      <CtaBand />
    </>
  );
}
