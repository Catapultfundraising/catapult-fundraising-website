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
const SLUG = "capital-campaign-case-for-support";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "How to write a capital campaign case for support";
const SUBTITLE = "The draft a feasibility study can actually test";
const DESCRIPTION =
  "How to write a capital campaign case for support: what it is, its parts, how a feasibility study tests the draft, and the mistakes that weaken it.";
const DATE = "2027-01-13";

export const revalidate = 3600;
const AUTHOR = "Anthony R. Alonso";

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
      "A case for support is the written argument for why the project matters, what it will change, what it will cost, and why a donor should invest now. It is the document interviewers and solicitors use. It is not a brochure, and it is not a substitute for a feasibility study.",
  },
  {
    question: "When should the case for support be written?",
    answer:
      "Write a draft before the feasibility study. The study comes first among campaign phases, and confidential interviews test whether that draft case resonates. After the study is delivered, revise the case. A campaign readiness phase happens only if the study recommends it.",
  },
  {
    question: "How long should a case for support be?",
    answer:
      "The internal working draft is usually longer than the public piece. Leadership needs enough detail to answer hard questions. Donors need a clear, shorter version. Length follows the questions the study and the quiet phase will actually face, not a page-count target.",
  },
  {
    question: "What is the difference between an internal and an external case?",
    answer:
      "The internal case is the working document for the board, staff, and solicitors: need, evidence, budget, gift chart logic, and objections. The external case is the donor-facing version of the same promise, written in the donor's language, without internal debate.",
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

export default function CaseForSupportGuide() {
  if (!isPostPublished(DATE)) notFound();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero eyebrow="Insights" title={HEADLINE} description={SUBTITLE} />
      <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
        <BlogArticleByline date={DATE} dateLabel="January 13, 2027" readTime="9 min read" />
        <BlogArticleHero
          src={`${IMG}/hero.jpg`}
          alt="A draft case for support, a fountain pen, a navy notebook, and a brass paperweight on a planning table"
        />
        <BlogArticleP>
          Boards often ask me for a finished case for support before anyone outside the building has been asked whether the project is urgent, believable, or worth a leadership gift. I understand the wish for a polished document. A case is not a design project. It is the argument a donor will test, first in a confidential interview and later in a solicitation.
        </BlogArticleP>
        <BlogArticleP>
          The feasibility study comes first. After the study is delivered, its findings decide whether a campaign readiness phase is needed. If the study finds gaps in the case, that is the moment to close them. Campaign planning, the quiet phase, the public phase, and stewardship follow. The free{" "}
          <BlogArticleLink href="/resources/campaign-readiness-assessment">Campaign Readiness Assessment</BlogArticleLink>{" "}
          is a self-check you can take anytime. It is not the readiness phase, and it does not replace the study.
        </BlogArticleP>
        <BlogArticleP>
          If you want the study itself, start with{" "}
          <BlogArticleLink href="/answers/what-is-a-capital-campaign-feasibility-study">what a capital campaign feasibility study is</BlogArticleLink>
          . If you want the sequence on a calendar, use the{" "}
          <BlogArticleLink href="/blog/capital-campaign-timeline">capital campaign timeline</BlogArticleLink>. This guide is about the draft those conversations have to test.
        </BlogArticleP>
        <BlogArticleQ>Write the case so a skeptical donor can argue with it. Then let the feasibility study do that work.</BlogArticleQ>
        <BlogArticleClear />

        <BlogArticleH2>What a case for support is</BlogArticleH2>
        <BlogArticleInfographicCard
          eyebrow="The job of the case"
          title="Four questions it must answer"
          items={[
            "What is the need, in terms a donor can see?",
            "What will the organization do about it?",
            "What will it cost, and what will a gift accomplish?",
            "Why does this gift matter now?",
          ]}
        />
        <BlogArticleP>
          I keep telling nonprofit clients that their case for support should be stronger now, because the need for support has rarely been greater. This is the time to go out and say, “If ever we needed you, it’s right now.” The case has to be about that.
        </BlogArticleP>
        <BlogArticleP>
          A capital campaign case for support is the written reason for the campaign. It names the problem, the proposed solution, the people who will benefit, the cost, and the invitation to invest. Solicitors use it. Interviewers use it. Donors decide against it when it is vague.
        </BlogArticleP>
        <BlogArticleP>
          It is not a history of the organization, a list of programs, or a stack of architectural renderings with a dollar goal on the cover. Those materials can support the case. They are not the case. For the campaign definition itself, see{" "}
          <BlogArticleLink href="/answers/what-is-a-capital-campaign">what a capital campaign is</BlogArticleLink>.
        </BlogArticleP>
        <BlogArticleP>
          I have a phrase I use with clients all the time: you need the steak and the sizzle. The steak is the case for support, the facts of the need, the plan, and the cost. The sizzle is the story that gets a donor emotionally involved, the “why” behind the gift. A case built only on facts is well organized but forgettable. A case that is all emotion has nothing solid underneath it. You need both.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>The parts of a working case</BlogArticleH2>
        <BlogArticleP>
          A draft that can survive a feasibility interview usually has the same bones, even when the sector changes. I look for these parts before anyone schedules interviews.
        </BlogArticleP>
        <BlogArticleChecklist
          items={[
            "The need, stated as a problem the community can recognize, not as an internal wish list.",
            "The proposed solution, including what will be different when the project is finished.",
            "Who benefits, named specifically enough that a donor can picture the result.",
            "The project budget and the campaign goal, kept distinct so construction cost is not treated as donor capacity.",
            "Why this organization is the right one to do the work, including leadership and track record already on the public record.",
            "The invitation: what a gift at a given level makes possible, without inventing naming opportunities the board has not approved.",
          ]}
        />
        <BlogArticleP>
          I once told a board that one of the beautiful things about their case was that it had a little bit of everything, and that this is usually a recipe for success in a major capital campaign. Different donors care about different parts of a project. When the case lays out those parts under one shared vision, it gives donors a choice, a menu to look at. A donor may care about one part and not another, and that’s okay.
        </BlogArticleP>
        <BlogArticleChecklist
          items={[
            "The objections you already expect, written down so interviewers can hear them instead of being surprised.",
          ]}
        />
        <BlogArticleP>
          The gift chart belongs next to the case, not inside a slogan. Our{" "}
          <BlogArticleLink href="/resources/gift-chart-calculator">gift chart calculator</BlogArticleLink>{" "}
          shows the math. The study is what tells you whether named prospects can fill it.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>How a feasibility study tests the draft case</BlogArticleH2>
        <BlogArticleInfographicCard
          eyebrow="Sequence"
          title="Study first, then revise"
          items={[
            "Approve a draft case before interviews.",
            "Conduct confidential interviews. No solicitation.",
            "Deliver the written report.",
            "Revise the case from the findings.",
            "Run readiness work only if the study recommends it.",
          ]}
        />
        <BlogArticleP>
          A <BlogArticleLink href="/services/feasibility-study">capital campaign feasibility study</BlogArticleLink> is a set of confidential interviews with the people whose support the campaign depends on. There is no solicitation during the study. That is what makes the feedback usable. Donors will tell a neutral interviewer that the case is unclear, the timing is wrong, or the goal is ahead of the relationships. They will rarely say that to the person who will later ask them for the gift.
        </BlogArticleP>
        <BlogArticleP>
          Interviews generally take about three months, and the written report follows within four weeks of the final interview. Larger multi-market studies can run closer to five months. The report confirms or corrects the goal and decides whether a readiness phase is needed. Read{" "}
          <BlogArticleLink href="/blog/why-a-feasibility-study-matters-before-a-capital-campaign">why a feasibility study matters before a capital campaign</BlogArticleLink>.
        </BlogArticleP>
        <BlogArticleP>
          If interviews show that people do not understand the project, the case is not ready for a printer. If they understand it and still will not consider a gift, the problem may be leadership, timing, or capacity, not adjectives. The study is how you tell those problems apart.
        </BlogArticleP>
        <BlogArticleP>
          When I describe a feasibility study to a board, I tell them the first thing we test is whether the case resonates. Does it interest them? Do they believe in it? And one of the most important things we look for is what people really think about the organization from a third-party perspective. Because the interviews are confidential, people will tell us things about leadership or direction that they might not tell you, and sometimes things you might not want to know. That is what informs how we develop the case for support.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>The internal case and the external case</BlogArticleH2>
        <BlogArticleP>
          I keep two versions on purpose. The internal case is the working document for the board, staff, and solicitors. It can include the budget, the gift-chart logic, the risks, and the questions the study still has to answer. The external case is what a donor reads. It keeps one consistent promise and drops the internal debate.
        </BlogArticleP>
        <BlogArticleP>
          Companies and foundations often need a different emphasis than individual donors, without a different mission. That distinction is the subject of{" "}
          <BlogArticleLink href="/blog/one-mission-two-cases-for-support">one mission, two cases for support</BlogArticleLink>. Do not write a second mission. Write a second way of showing the same need.
        </BlogArticleP>
        <BlogArticleP>
          I said this recently in a proposal meeting: it’s almost as if we’d have to have two different cases for support, one for corporate funders and one for traditional philanthropists and family foundations. We can do that. We adjust the case and what it looks like for each audience, without changing the mission underneath it.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>Length and format</BlogArticleH2>
        <BlogArticleP>
          There is no honest page count that fits every campaign. A church building case and a university endowment case do not need the same length. What I do insist on is a short version that a solicitor can say out loud, and a longer internal version that can answer a follow-up question.
        </BlogArticleP>
        <BlogArticleP>
          Format follows use. Interviewers need a leave-behind that matches what they said in the room. Quiet-phase solicitors need a document that supports a specific ask. Public-phase materials come later, after the quiet-phase threshold, and they should not introduce a new promise. Print, PDF, and a conversation script should say the same thing.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>Common mistakes</BlogArticleH2>
        <BlogArticleChecklist
          items={[
            "Writing the case after the goal has already been announced.",
            "Treating the project budget as the campaign goal, without testing donor capacity.",
            "Leading with the organization's history instead of the need a donor can see.",
          ]}
        />
        <BlogArticleP>
          I tell clients that giving is about feeling good and feeling connected, and that this often matters more than the brick-and-mortar case. History and nostalgia can help a donor feel that connection. But at the end of the day, people give to people. I say this when I train boards all the time: I don’t care how great your mission is, if the wrong person goes in to make the ask, you’re not going to get a gift.
        </BlogArticleP>
        <BlogArticleChecklist
          items={[
            "Using one generic document for the board, the interview, and the public launch.",
            "Skipping the feasibility study and calling a staff workshop a test of the case.",
            "Starting campaign readiness work before the study is delivered, or treating the free self-check as that phase.",
            "Letting design finish before the argument is clear.",
          ]}
        />
        <BlogArticleP>
          The most expensive of those mistakes is announcing a goal the case has not earned. See{" "}
          <BlogArticleLink href="/answers/biggest-capital-campaign-mistakes">the biggest capital campaign mistakes</BlogArticleLink>.
        </BlogArticleP>
        <BlogArticleClear />

        <BlogArticleH2>A case-for-support checklist</BlogArticleH2>
        <BlogArticleChecklist
          items={[
            "Write a draft case before the feasibility study, and approve it before interviews begin.",
            "Keep the project budget and the campaign goal as separate numbers until the study tests capacity.",
            "Prepare an internal working case and a shorter donor-facing case that make the same promise.",
            "Use confidential interviews to test the draft. Do not solicit during the study.",
            "Revise the case from the written report. Do not skip that revision because a designer is waiting.",
            "If the study recommends a readiness phase, close the case gaps it named before campaign planning.",
            "Train solicitors on the case before the first quiet-phase visit.",
          ]}
        />
        <BlogArticleClear />

        <BlogArticleFaqs heading="Questions about the case for support" faqs={FAQS} />
        <BlogArticleConversation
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
      <CtaBand />
    </>
  );
}
