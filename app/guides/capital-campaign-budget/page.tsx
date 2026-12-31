import { notFound } from "next/navigation";
import { isPostPublished } from "@/lib/post-publish";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";
import { RelatedReading } from "@/components/related-reading";
import { GuideNextMonth } from "@/components/guide-next";
import {
  BlogArticleByline,
  BlogArticleChecklist,
  BlogArticleClear,
  BlogArticleConversation,
  BlogArticleFaqs,
  BlogArticleH2,
  BlogArticleHero,
  BlogArticleInfographicCard,
  BlogArticleP,
  BlogArticleQ,
} from "@/components/blog-article";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "capital-campaign-budget";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "How to Budget a Capital Campaign";
const SUBTITLE = "A capital campaign needs its own operating budget.";
const DESCRIPTION =
  "A capital campaign needs its own operating budget, separate from the project. The feasibility study is the first expense to consider.";
const DATE = "2027-02-10";

export const revalidate = 3600;
const AUTHOR = "Catapult Fundraising";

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
    alternates: { canonical: `/guides/${SLUG}` },
    authors: [{ name: AUTHOR }],
    openGraph: {
      type: "article",
      title: HEADLINE,
      description: DESCRIPTION,
      url: `${SITE_URL}/guides/${SLUG}`,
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
    question: "Why does a capital campaign need its own budget?",
    answer:
      "A capital campaign needs its own operating budget. That budget is separate from the cost of the building, program, or endowment the organization hopes to fund. It also shouldn’t be calculated simply as a percentage of the gifts raised.",
  },
  {
    question: "How much of the campaign goal should boards plan for campaign expenses?",
    answer:
      "We generally tell boards to plan on approximately 5 to 10 percent of the campaign goal for campaign expenses. This is a planning guideline, not a universal industry standard or a quote for professional counsel.",
  },
  {
    question: "When do campaign costs begin?",
    answer:
      "The first expense to consider is the feasibility study. The study comes first. Once the report is delivered, its findings help determine whether a campaign readiness phase is necessary. Campaign planning, the quiet phase, the public phase, and stewardship follow.",
  },
  {
    question: "Should campaign counsel be paid a percentage of dollars raised?",
    answer:
      "Reputable campaign counsel generally works on a retainer or project-fee arrangement. Percentage-based compensation tied to dollars raised is not an ethical fee structure for fundraising counsel.",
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
      author: { "@type": "Organization", name: "Catapult Fundraising", "@id": `${SITE_URL}/#organization` },
      publisher: { "@type": "Organization", name: "Catapult Fundraising", "@id": `${SITE_URL}/#organization` },
      mainEntityOfPage: `${SITE_URL}/guides/${SLUG}`,
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Campaign Guides", item: `${SITE_URL}/guides` },
        { "@type": "ListItem", position: 3, name: HEADLINE, item: `${SITE_URL}/guides/${SLUG}` },
      ],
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
      <PageHero eyebrow="Campaign Guides" title={HEADLINE} description={SUBTITLE} />
      <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <ShareButtons url={`/guides/${SLUG}`} title={HEADLINE} />
        <BlogArticleByline date={DATE} dateLabel="February 10, 2027" readTime="12 min read" authorLine="BY CATAPULT FUNDRAISING" role="" />
        <BlogArticleHero
          src={`${IMG}/hero.jpg`}
          alt="A calculator, a blank budget sheet, a pencil, a coffee cup, and a navy notebook on a planning table"
        />
        <BlogArticleP>
          Boards often ask us what a capital campaign costs before they have agreed on the project, identified the prospective donor pool, or determined whether the fundraising goal is realistic. We understand the question. A capital campaign is a significant undertaking, often lasting several years, and organizations need to understand what they’re getting into financially before they begin.
        </BlogArticleP>
        <BlogArticleP>
          One of the first things we explain is that a capital campaign needs its own operating budget. That budget is separate from the cost of the building, program, or endowment the organization hopes to fund. It also shouldn’t be calculated simply as a percentage of the gifts raised.
        </BlogArticleP>
        <BlogArticleP>
          There are several expenses to consider, and the timing of those expenses matters just as much as the total.
        </BlogArticleP>
        <BlogArticleP>
          The first expense to consider is the feasibility study. Until you understand the potential for the campaign, it is difficult to put together a realistic budget for the years ahead.
        </BlogArticleP>
        <BlogArticleP>
          The study comes first. Once the report is delivered, its findings help determine whether a campaign readiness phase is necessary. Campaign planning, the quiet phase, the public phase, and stewardship follow.
        </BlogArticleP>
        <BlogArticleQ>The study comes first.</BlogArticleQ>
        <BlogArticleClear />

        <BlogArticleH2>Keep the campaign budget separate from the project budget</BlogArticleH2>
        <BlogArticleInfographicCard
          eyebrow="Two budgets"
          title="Two budgets, and don’t mix the numbers"
          items={[
            "Project budget: building, endowment target, or program cost.",
            "Campaign budget: the cost of raising the goal.",
            "Feasibility study: the first campaign expense.",
            "Counsel and staffing: priced after the scope is known.",
          ]}
        />
        <BlogArticleP>
          The project budget tells you what it will cost to complete the work. The campaign budget covers what the organization needs to spend to raise the money.
        </BlogArticleP>
        <BlogArticleP>
          Those are two different financial plans, and both need to be considered before the board makes major commitments.
        </BlogArticleP>
        <BlogArticleP>
          The project budget might include construction, equipment, land acquisition, program expansion, or an endowment contribution. The campaign budget includes the feasibility study, campaign counsel, staff, solicitation materials, events, donor software, public-phase outreach, and stewardship.
        </BlogArticleP>
        <BlogArticleP>
          When we present a feasibility study report to a board, we explain that the campaign expenses need to be considered when determining the overall fundraising goal. The money raised has to support the project, but the organization also needs the resources to conduct the campaign successfully.
        </BlogArticleP>
        <BlogArticleP>
          That means accounting for solicitation materials, a campaign coordinator if one is needed, professional counsel, and the other expenses that come with managing a multi-year fundraising effort.
        </BlogArticleP>
        <BlogArticleP>
          A well-run feasibility study generally ranges between $50,000 and $75,000, depending on the number of interviews, travel requirements, and geography. That figure is also published on our study pages.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>Cost categories to include in the campaign budget</BlogArticleH2>
        <BlogArticleP>There are several expenses that organizations should consider when developing their campaign budget.</BlogArticleP>
        <BlogArticleP>
          Feasibility study: This is the first major expense. It covers confidential interviews, travel, analysis, and the written report. The study helps determine whether the organization should move forward and what needs to happen before the campaign begins.
        </BlogArticleP>
        <BlogArticleP>
          Campaign counsel: Professional counsel can assist with campaign planning, quiet-phase strategy, gift solicitation, committee development, and coaching. The scope of these services will depend on the size and complexity of the campaign, so this expense should be priced through a proposal.
        </BlogArticleP>
        <BlogArticleP>
          Staff: This is an expense that organizations sometimes underestimate. Campaigns require people to manage donor information, coordinate visits, process gifts, maintain pledge schedules, and keep solicitors organized.
        </BlogArticleP>
        <BlogArticleP>
          When an organization doesn’t have an established development team, we often recommend hiring a campaign coordinator. Someone needs to be responsible for the day-to-day activity. That includes tracking donors, scheduling visits, following up with solicitors, and recording pledge commitments as they come in.
        </BlogArticleP>
        <BlogArticleP>
          We’ve seen organizations try to have the executive director or pastor manage all of this while continuing to run the organization. It rarely works well. Campaigns generate an enormous amount of activity, and someone needs to be accountable for keeping everything moving.
        </BlogArticleP>
        <BlogArticleP>
          Depending on the size of the campaign, the coordinator may begin part-time and eventually move into a full-time position.
        </BlogArticleP>
        <BlogArticleP>
          There is also an opportunity to use the campaign budget to help support new staff positions through a step-down arrangement. For example, the campaign might cover all of a new employee’s salary during the first year, with the organization gradually assuming more of the expense in subsequent years.
        </BlogArticleP>
        <BlogArticleP>
          We like this approach because it gives the organization time to build its development capacity and plan for the long-term expense of retaining good people after the campaign ends. Of course, the arrangement needs to be clearly understood by the board and accounted for in both the campaign and operating budgets.
        </BlogArticleP>
        <BlogArticleP>
          Materials: These include the case for support, solicitation materials, gift proposals, donor leave-behinds, and eventually public-phase campaign materials. We generally advise organizations not to spend heavily on design until the case has been tested and the campaign direction is clear.
        </BlogArticleP>
        <BlogArticleP>
          Events: Campaign events can be useful for cultivating relationships and bringing prospective donors together. However, they should support the solicitation strategy rather than become a substitute for asking people to make gifts.
        </BlogArticleP>
        <BlogArticleP>
          Donor software: Organizations need a reliable way to track prospects, donor activity, pledges, payments, and reporting. The board and campaign leadership should be able to see what’s happening throughout the campaign.
        </BlogArticleP>
        <BlogArticleP>
          Public-phase calling: Once the campaign reaches the appropriate level of commitments, additional staff or outside calling resources may be needed to reach a broader audience.
        </BlogArticleP>
        <BlogArticleP>
          Stewardship: Recognition, donor reporting, pledge reminders, and ongoing communication all need to be considered. Campaign gifts are frequently paid over several years, and organizations have an obligation to maintain those relationships long after the public announcement.
        </BlogArticleP>
        <BlogArticleP>
          Catapult does not publish its consulting fees in this article because the scope of counsel varies considerably from one campaign to another. We develop a customized proposal after discussing the goal, timeline, and services required.
        </BlogArticleP>
        <BlogArticleP>
          Reputable campaign counsel generally works on a retainer or project-fee arrangement. Percentage-based compensation tied to dollars raised is not an ethical fee structure for fundraising counsel.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>Budgeting as a share of the goal</BlogArticleH2>
        <BlogArticleP>
          We generally tell boards to plan on approximately 5 to 10 percent of the campaign goal for campaign expenses. This is a planning guideline, not a universal industry standard or a quote for professional counsel.
        </BlogArticleP>
        <BlogArticleP>
          The actual percentage depends on several factors, including the size of the campaign, geographic reach, existing staff capacity, the length of the campaign, and whether the budget includes the public phase and stewardship.
        </BlogArticleP>
        <BlogArticleP>
          Smaller campaigns can have a higher expense percentage because certain costs don’t decrease proportionately with the fundraising goal. A feasibility study, campaign management, and basic solicitation materials still require a meaningful investment, even when the campaign is relatively small.
        </BlogArticleP>
        <BlogArticleP>
          Larger campaigns may be able to spread those expenses across a broader fundraising goal, although they can also require more extensive staffing and professional support.
        </BlogArticleP>
        <BlogArticleP>
          We encourage boards to look carefully at what they’re budgeting for and why. The goal shouldn’t be to spend as little as possible. It should be to make sure the organization has the resources necessary to raise the money successfully while managing expenses responsibly.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>When the costs land</BlogArticleH2>
        <BlogArticleInfographicCard
          eyebrow="Timing"
          title="Costs follow the phases"
          items={[
            "First, the feasibility study.",
            "Readiness work only if recommended.",
            "Then planning, materials, and committee training.",
            "The quiet phase carries counsel, staff, and cultivation.",
            "Public-phase calling and stewardship come after the appropriate campaign threshold.",
          ]}
        />
        <BlogArticleP>
          One of the mistakes organizations make is assuming that all campaign expenses will occur at the same time. They won’t. The budget needs to reflect the different stages of the campaign.
        </BlogArticleP>
        <BlogArticleP>
          Feasibility study: The initial expenses occur during the study, which generally involves approximately three months of interviews, followed by up to four weeks for the written report. This is when the organization learns whether the project and fundraising goal have the potential to succeed.
        </BlogArticleP>
        <BlogArticleP>
          Campaign readiness: After the report is delivered, a readiness phase may be recommended if there are issues that need to be addressed. This could involve strengthening board engagement, improving donor relationships, developing leadership, or addressing weaknesses in the case for support. The organization should budget for this work only when the findings indicate it is needed.
        </BlogArticleP>
        <BlogArticleP>
          Campaign planning: Once the organization is ready to move forward, planning typically takes another three to six months. This is when campaign leadership, committees, gift strategies, solicitation materials, and operating procedures are developed.
        </BlogArticleP>
        <BlogArticleP>
          Quiet phase: This is generally the most intensive fundraising period. It can last 24 to 36 months and includes major-gift solicitation, campaign counsel, staff, donor cultivation, and ongoing management.
        </BlogArticleP>
        <BlogArticleP>
          Public phase: Once the campaign has secured approximately 70 to 80 percent of its goal, the organization may be ready to move into a broader public campaign. This is when additional outreach, communications, and calling expenses may become necessary. The actual transition should also reflect the strength of the remaining prospect pool and the organization’s leadership commitments.
        </BlogArticleP>
        <BlogArticleP>
          Stewardship and pledge fulfillment: These expenses continue after the campaign goal is announced. Many campaign gifts are pledged over three to five years, so the organization needs to maintain donor relationships, track payments, provide updates, and recognize the people who made the campaign possible.
        </BlogArticleP>
        <BlogArticleP>
          One of the things we always try to explain to clients is that a pledged campaign goal and cash received are two different things. Just because an organization announces that it has raised $10 million doesn’t mean $10 million is sitting in its bank account.
        </BlogArticleP>
        <BlogArticleP>
          The organization needs to have a plan for managing the campaign financially while those pledges are being fulfilled.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>Understanding the cash flow challenge</BlogArticleH2>
        <BlogArticleP>We always try to be honest with clients, even when our team thinks we say too much.</BlogArticleP>
        <BlogArticleP>
          One of the conversations we have early in the process is about when they can expect to see campaign revenue. Organizations sometimes assume that once the campaign begins, money will start coming in relatively quickly. That’s not necessarily the case.
        </BlogArticleP>
        <BlogArticleP>
          We tell them it could be 12 to 14 months before they begin seeing meaningful campaign revenue. There is a lot of work that happens before major solicitations are made, and even then, some gifts will be paid over several years.
        </BlogArticleP>
        <BlogArticleP>
          Of course, every campaign is different. Occasionally, an organization receives a significant early gift that helps get things moving. But we don’t like building a financial plan around the hope that something like that will happen.
        </BlogArticleP>
        <BlogArticleP>The real question is how the campaign will be funded until those dollars start coming in.</BlogArticleP>
        <BlogArticleP>
          For organizations that are cash-strapped but ready to begin, one possibility is to approach a committed donor about providing initial funding for campaign expenses. We’ve seen this work in other campaigns. Sometimes a donor agrees to cover several months of expenses at a time, allowing the organization to get started while seeing progress before making the next commitment.
        </BlogArticleP>
        <BlogArticleP>
          It’s one approach worth considering when an organization has the potential to run a successful campaign but doesn’t have the operating cash to support the early work.
        </BlogArticleP>
        <BlogArticleP>
          The important thing is to have that conversation before the campaign begins. Boards need to understand the financial commitment, the timing of expenses, and how the organization will manage its cash flow throughout the process.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>A capital campaign budget checklist</BlogArticleH2>
        <BlogArticleP>Before approving a campaign budget, make sure the organization has considered the following:</BlogArticleP>
        <BlogArticleChecklist
          items={[
            "Keep the project budget and campaign budget separate.",
            "Budget for the feasibility study before committing to a full campaign.",
            "Establish a realistic fundraising goal based on the study findings.",
            "Obtain a proposal for campaign counsel based on the actual scope of work.",
            "Use a retainer or project fee rather than percentage-based compensation.",
            "Hold major materials and event expenses until the feasibility study has tested the case.",
            "Include staff time, campaign coordination, donor software, and pledge processing.",
            "Determine how campaign expenses will be funded before meaningful gifts begin arriving.",
            "Budget for public-phase calling and outreach when appropriate.",
            "Include stewardship and pledge management for the years following the campaign announcement.",
            "Make sure the board understands the full financial commitment before approving the campaign.",
          ]}
        />
        <BlogArticleP>
          A capital campaign is a major investment for any nonprofit organization. The money raised can transform an organization, expand its reach, and help it serve its community in ways that might not otherwise be possible.
        </BlogArticleP>
        <BlogArticleP>
          But getting there requires more than setting a fundraising goal and hiring a consultant. It takes planning, people, resources, and a realistic understanding of what it will cost to get the job done.
        </BlogArticleP>
        <BlogArticleP>
          We would much rather have a board understand those expenses before the campaign begins than have to explain six months into the process why the organization doesn’t have the resources to support the work.
        </BlogArticleP>
        <BlogArticleP>
          A good campaign budget isn’t simply about controlling expenses. It’s about making sure the organization has what it needs to succeed.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleFaqs heading="Questions about a capital campaign budget" faqs={FAQS} />
        <BlogArticleConversation
          meetingLabel="Book a conversation"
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
      <GuideNextMonth currentSlug={SLUG} />
      <CtaBand />
    </>
  );
}
