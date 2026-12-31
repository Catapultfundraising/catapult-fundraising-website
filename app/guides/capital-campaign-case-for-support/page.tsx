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
  BlogArticleLink,
  BlogArticleP,
  BlogArticleQ,
} from "@/components/blog-article";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "capital-campaign-case-for-support";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "How to Write a Capital Campaign Case for Support";
const SUBTITLE = "The draft a feasibility study can actually test";
const DESCRIPTION =
  "A case for support is the argument behind the campaign. The feasibility study tests that draft before it is put in front of donors.";
const DATE = "2027-01-13";

export const revalidate = 3600;
const AUTHOR = "Catapult Fundraising";

export function generateMetadata() {
  if (!isPostPublished(DATE)) notFound();
  return {
    title: { absolute: "How to Write a Case for Support | Catapult" },
    description: DESCRIPTION,
    keywords: [
      "capital campaign case for support",
      "case for support",
      "campaign case statement",
      "internal case for support",
      "feasibility study case for support",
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
      images: [{ url: `${SITE_URL}${IMG}/hero.jpg`, width: 1152, height: 864, alt: "A draft case for support, a fountain pen, a navy notebook, and a brass paperweight on a planning table" }],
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
    question: "What is a capital campaign case for support?",
    answer:
      "A capital campaign case for support explains why the campaign matters and why someone should consider making a significant investment in it. It should clearly communicate the need, what the organization intends to accomplish, who will benefit, and what it will take financially to make it happen.",
  },
  {
    question: "When should a draft case be written?",
    answer:
      "We develop a draft case before the interviews begin. The purpose isn’t to have a finished document. It’s to give interview participants something substantive to react to and help us understand whether the project resonates with the people whose support the campaign will need.",
  },
  {
    question: "How long should a case for support be?",
    answer:
      "There isn’t a standard page count that works for every capital campaign. What we do believe every campaign needs is a concise version that a solicitor can comfortably explain in a conversation, along with a more detailed working document that can answer questions when they come up.",
  },
  {
    question: "What is the difference between an internal case and an external case?",
    answer:
      "The internal case is the working document used by the board, staff, and campaign solicitors. The external case is the version prospective donors see. It should be more focused, easier to follow, and centered on the reasons someone should consider supporting the project.",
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

export default function CaseForSupportGuide() {
  if (!isPostPublished(DATE)) notFound();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero eyebrow="Campaign Guides" title={HEADLINE} description={SUBTITLE} />
      <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <ShareButtons url={`/guides/${SLUG}`} title={HEADLINE} />
        <BlogArticleByline date={DATE} dateLabel="January 13, 2027" readTime="12 min read" authorLine="BY CATAPULT FUNDRAISING" role="" />
        <BlogArticleHero
          src={`${IMG}/hero.jpg`}
          alt="A draft case for support, a fountain pen, a navy notebook, and a brass paperweight on a planning table"
        />
        <BlogArticleP>
          Boards often ask us for a finished case for support before anyone outside the organization has been asked whether the project is urgent, believable, or worthy of a significant investment. We understand why. Everyone wants something tangible to look at, and a beautifully designed case can make a campaign feel real.
        </BlogArticleP>
        <BlogArticleP>
          But a case for support is much more than a design project. It is the argument behind the campaign. It needs to explain why the project matters, what the organization intends to accomplish, and why a donor should consider making a significant gift. And before that argument is put in front of prospective donors, it needs to be tested.
        </BlogArticleP>
        <BlogArticleP>That’s why the feasibility study comes first.</BlogArticleP>
        <BlogArticleP>
          We develop a draft case before the interviews begin. The purpose isn’t to have a finished document. It’s to give interview participants something substantive to react to and help us understand whether the project resonates with the people whose support the campaign will need.
        </BlogArticleP>
        <BlogArticleP>
          After the study is delivered, its findings help determine whether a campaign readiness phase is necessary. If there are weaknesses in the case, concerns about leadership, or questions about the organization’s ability to execute the project, those issues need to be addressed before moving forward with campaign planning, the quiet phase, and eventually the public phase.
        </BlogArticleP>
        <BlogArticleP>
          The free Campaign Readiness Assessment is a self-check organizations can complete at any time. It is not the campaign readiness phase, which is a separate step that may be recommended following a feasibility study.
        </BlogArticleP>
        <BlogArticleQ>That’s why the feasibility study comes first.</BlogArticleQ>
        <BlogArticleClear />

        <BlogArticleH2>What a case for support is</BlogArticleH2>
        <BlogArticleInfographicCard
          eyebrow="The case"
          title="The four questions a case must answer"
          items={[
            "What is the need?",
            "What will the organization do about it?",
            "What will it cost, and what will a gift accomplish?",
            "Why does this matter now?",
          ]}
        />
        <BlogArticleP>
          We keep telling nonprofit clients that the need for charitable support has rarely been greater. There are important projects that organizations cannot accomplish through their annual operating budgets alone. Sometimes the difference between continuing to serve a community and significantly expanding that service comes down to whether people understand the need and are willing to invest in the solution.
        </BlogArticleP>
        <BlogArticleP>
          This is the time to go out and say, “If ever we needed you, it’s right now.”
        </BlogArticleP>
        <BlogArticleP>But you have to give people a reason to believe that their support will make a difference.</BlogArticleP>
        <BlogArticleP>
          A capital campaign case for support explains why the campaign matters and why someone should consider making a significant investment in it. It should clearly communicate the need, what the organization intends to accomplish, who will benefit, and what it will take financially to make it happen.
        </BlogArticleP>
        <BlogArticleP>
          More importantly, it needs to give everyone involved in the campaign a compelling and consistent story to tell. Board members, staff, volunteers, and campaign solicitors should understand the case and be able to explain why this project deserves support. If they can’t communicate that convincingly, it’s unreasonable to expect a donor to figure it out on their own.
        </BlogArticleP>
        <BlogArticleP>We have a phrase we use with clients all the time: you need the steak and the sizzle.</BlogArticleP>
        <BlogArticleP>
          The steak is the substance of the case: the facts, the need, the plan, and the financial investment required. The sizzle is the story that gets someone emotionally involved and helps them understand why the project matters. A case built entirely around facts can be informative but forgettable. On the other hand, an emotional story without enough substance won’t give a donor the confidence to make a major investment.
        </BlogArticleP>
        <BlogArticleP>You need both.</BlogArticleP>
        <BlogArticleP>
          A case for support also shouldn’t become a history of the organization or a collection of program descriptions and architectural renderings. Those things can help tell the story, but the focus needs to remain on the need and what the organization intends to accomplish.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>The parts of a working case</BlogArticleH2>
        <BlogArticleP>Although every campaign is different, most effective cases address several important questions.</BlogArticleP>
        <BlogArticleChecklist
          items={[
            "The need: What problem are you trying to solve? Explain it in terms the community can understand rather than presenting an internal organizational wish list.",
            "The proposed solution: What does the organization plan to do, and what will be different when the project is completed?",
            "Who benefits: Identify the people and communities who will benefit from the investment. Help donors picture the difference their support will make.",
            "The financial picture: Explain the project budget and the campaign goal. These are two different numbers, and both need to be understood.",
            "The organization’s ability to deliver: Why is this organization the right one to take on the project? What experience, leadership, and community relationships support that belief?",
            "The invitation to invest: Give donors a clear understanding of what their support can accomplish. Naming opportunities and gift recognition should reflect what the board has actually approved.",
            "The concerns: Think about the questions and objections donors are likely to raise. These should be addressed before the organization begins soliciting gifts.",
          ]}
        />
        <BlogArticleP>
          One thing we have learned over the years is that a capital campaign can appeal to donors for very different reasons.
        </BlogArticleP>
        <BlogArticleP>
          We once told a board that one of the strengths of its case was that it had a little bit of everything. Different donors were going to connect with different parts of the project, and that was a good thing. When the case presents several meaningful components under one shared vision, it gives donors an opportunity to support the part that matters most to them.
        </BlogArticleP>
        <BlogArticleP>
          One donor may be passionate about a particular program. Another may care more about the building or the people who will benefit from it. They don’t necessarily have to be interested in every part of the project to make a significant gift.
        </BlogArticleP>
        <BlogArticleP>
          The gift chart should also be developed alongside the case. Our{" "}
          <BlogArticleLink href="/resources/gift-chart-calculator">gift chart calculator</BlogArticleLink>{" "}
          can help organizations understand the number and size of gifts needed to reach a goal. But the feasibility study is what helps determine whether the organization has relationships with prospective donors who could realistically make those gifts.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>How a feasibility study tests the draft case</BlogArticleH2>
        <BlogArticleInfographicCard
          eyebrow="Sequence"
          title="Study first, then revise"
          items={[
            "Develop and approve a draft case.",
            "Conduct confidential interviews, with no solicitation.",
            "Deliver the written report.",
            "Revise the case based on findings.",
            "Conduct readiness work if recommended.",
          ]}
        />
        <BlogArticleP>
          A feasibility study is one of the most important steps in preparing for a capital campaign. It gives an organization the opportunity to hear what prospective donors, community leaders, and other important stakeholders think before making major commitments.
        </BlogArticleP>
        <BlogArticleP>
          The study involves confidential interviews with individuals whose support the campaign may depend on. There is no solicitation during these interviews. That distinction is important because people are generally more comfortable sharing their concerns when they know they aren’t being asked to make a gift.
        </BlogArticleP>
        <BlogArticleP>
          They may question the size of the project, disagree with the timing, express concerns about leadership, or tell us they don’t believe the organization has the relationships necessary to reach its goal. These are conversations that people might be reluctant to have directly with the executive director, board chair, or eventual solicitor.
        </BlogArticleP>
        <BlogArticleP>
          When we describe a feasibility study to a board, we explain that one of the first things we want to understand is whether the case resonates. Does the project interest people? Do they believe in what the organization is trying to accomplish? Do they understand why the investment is needed?
        </BlogArticleP>
        <BlogArticleP>
          We also want to know what people really think about the organization. The interviews give us an opportunity to hear a third-party perspective on leadership, direction, reputation, and the organization’s ability to carry out the project. Sometimes people will share things that the organization may not want to hear, but those are often the things it needs to hear.
        </BlogArticleP>
        <BlogArticleP>
          The feedback helps us determine whether the case needs to be strengthened, whether the campaign goal is realistic, and what needs to happen before the organization moves forward.
        </BlogArticleP>
        <BlogArticleP>
          Interviews generally take about three months, with the written report following within four weeks of the final interview. Larger studies involving multiple markets can take closer to five months.
        </BlogArticleP>
        <BlogArticleP>
          If people don’t understand the project, the case needs more work. If they understand it but aren’t interested in making a gift, there may be other issues to consider, including leadership, timing, relationships, or the organization’s fundraising capacity.
        </BlogArticleP>
        <BlogArticleP>The important thing is to understand why before investing in a full campaign.</BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>The internal case and the external case</BlogArticleH2>
        <BlogArticleP>We generally recommend maintaining two versions of the case for support.</BlogArticleP>
        <BlogArticleP>
          The internal case is the working document used by the board, staff, and campaign solicitors. It can include the project budget, gift chart, campaign strategy, potential risks, and questions that still need to be answered. It is a resource for the people responsible for planning and carrying out the campaign.
        </BlogArticleP>
        <BlogArticleP>
          The external case is the version prospective donors see. It should be more focused, easier to follow, and centered on the reasons someone should consider supporting the project. It needs to communicate the same overall vision without exposing all of the internal discussions and planning considerations.
        </BlogArticleP>
        <BlogArticleP>There may also be occasions when the case needs to be presented differently to different audiences.</BlogArticleP>
        <BlogArticleP>
          We said this recently during a proposal meeting. We may need two different approaches, one for corporate funders and another for traditional philanthropists and family foundations. That’s perfectly reasonable. Corporate funders may be more interested in community impact, workforce development, or broader economic benefits. Individuals and family foundations may connect more closely with the people served or the organization’s mission.
        </BlogArticleP>
        <BlogArticleP>
          We can adjust the emphasis and presentation without changing the mission or the underlying purpose of the campaign.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>Length and format</BlogArticleH2>
        <BlogArticleP>
          There isn’t a standard page count that works for every capital campaign. The size of the project, the complexity of the organization, and the intended audience all influence how much information needs to be included.
        </BlogArticleP>
        <BlogArticleP>
          What we do believe every campaign needs is a concise version that a solicitor can comfortably explain in a conversation, along with a more detailed working document that can answer questions when they come up.
        </BlogArticleP>
        <BlogArticleP>
          The format should also reflect how the case will be used. Someone conducting a feasibility interview may need a leave-behind that reinforces the conversation. A solicitor preparing for a quiet-phase visit needs something that supports a specific gift request. Public-phase materials will eventually need to reach a much broader audience.
        </BlogArticleP>
        <BlogArticleP>
          The important thing is that all of these materials tell the same story. You don’t want to introduce a new promise or a different explanation of the project every time the audience changes.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>Common mistakes when developing a case for support</BlogArticleH2>
        <BlogArticleP>Over the years, We’ve seen organizations make several of the same mistakes.</BlogArticleP>
        <BlogArticleP>
          Announcing the campaign goal before testing it. Organizations sometimes become so committed to a number that they forget to determine whether the prospective donor base can support it.
        </BlogArticleP>
        <BlogArticleP>
          Confusing the project with the case. A beautiful building, an expanded facility, or a new program may be exciting to the organization. The challenge is helping donors understand why it matters to the people being served.
        </BlogArticleP>
        <BlogArticleP>
          Leading with organizational history. History can be important, particularly when an organization has a strong community connection. But it shouldn’t take so long to get to the actual need that donors lose interest.
        </BlogArticleP>
        <BlogArticleP>
          We tell clients that giving is about feeling good and feeling connected. That connection can come from the organization’s history, its mission, or a personal experience with the people it serves. But at the end of the day, people give to people.
        </BlogArticleP>
        <BlogArticleP>
          We say this when we train boards all the time: we don’t care how great your mission is, if the wrong person goes in to make the ask, you’re not going to get a gift.
        </BlogArticleP>
        <BlogArticleP>
          Using the same document for every audience. The board, the feasibility interviewer, the solicitor, and the general public have different information needs. The case should be developed with those differences in mind.
        </BlogArticleP>
        <BlogArticleP>
          Skipping the feasibility study. A staff discussion or board workshop can be helpful, but it isn’t a substitute for confidential conversations with people outside the organization.
        </BlogArticleP>
        <BlogArticleP>
          Spending too much time on design too early. We have seen organizations get excited about the appearance of a case before they have worked through the argument itself. The content needs to be right before the design is finalized.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>A case-for-support checklist</BlogArticleH2>
        <BlogArticleP>Before moving forward with a capital campaign, make sure the organization has addressed the following:</BlogArticleP>
        <BlogArticleChecklist
          items={[
            "Develop a draft case before the feasibility study and approve it before interviews begin.",
            "Explain the need, the proposed solution, who benefits, and what the investment will accomplish.",
            "Keep the project budget and campaign goal separate.",
            "Prepare an internal working case and a shorter donor-facing version that communicate the same vision.",
            "Use confidential interviews to test the draft. Do not solicit during the study.",
            "Review the written feasibility report and revise the case based on its findings.",
            "If the study recommends a readiness phase, address the issues identified before moving into campaign planning.",
            "Train solicitors on the case before the first quiet-phase visit.",
          ]}
        />
        <BlogArticleP>
          A strong case for support gives a campaign direction and gives solicitors a story they can confidently share. But it also needs to withstand questions from people who may be considering some of the largest charitable gifts they have ever made.
        </BlogArticleP>
        <BlogArticleP>
          That’s why we believe the best case for support isn’t necessarily the one with the best graphics or the most impressive language. It’s the one that clearly explains why the project matters, makes a compelling argument for investment, and holds up when prospective donors start asking questions.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleFaqs heading="Questions about the case for support" faqs={FAQS} />
        <BlogArticleConversation
          meetingLabel="Book a conversation"
          heading="Talk through the draft case"
          body="Tell us the project, the draft goal, and who has already seen the case. We will help you see what a feasibility study still needs to test."
        />
      </article>
      <RelatedReading
        heading="Pages that belong next to a draft case."
        postSlugs={[
          "why-a-feasibility-study-matters-before-a-capital-campaign",
          "one-mission-two-cases-for-support",
          "capital-campaign-timeline",
        ]}
        answerSlugs={[
          "what-is-a-capital-campaign-feasibility-study",
          "what-is-a-capital-campaign",
          "how-do-you-plan-and-conduct-a-capital-campaign",
        ]}
      />
      <GuideNextMonth currentSlug={SLUG} />
      <CtaBand />
    </>
  );
}
