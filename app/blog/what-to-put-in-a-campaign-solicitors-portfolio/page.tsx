import Image from "next/image";
import type { ReactNode } from "react";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "what-to-put-in-a-campaign-solicitors-portfolio";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "What to Put in a Campaign Solicitor’s Portfolio";
const DESCRIPTION = "Amy Wiles on the relationship history, proposed ask and clear next steps every campaign solicitor needs before a donor conversation.";
const DATE = "2026-11-30";

export const metadata = {
  title: { absolute: "What to Put in a Campaign Solicitor’s Portfolio | Catapult Fundraising" },
  description: "Amy Wiles on the relationship history, proposed ask and clear next steps every campaign solicitor needs before a donor conversation.",
  keywords: ["campaign solicitor portfolio", "capital campaign prospect assignments", "major gift solicitation", "donor conversation preparation"],
  alternates: { canonical: `/blog/${SLUG}` },
  authors: [{ name: "Amy Wiles" }],
  openGraph: {
    type: "article",
    title: HEADLINE,
    description: DESCRIPTION,
    url: `${SITE_URL}/blog/${SLUG}`,
    publishedTime: DATE,
    modifiedTime: DATE,
    authors: ["Amy Wiles"],
    images: [{ url: `${SITE_URL}${IMG}/social-card.png`, width: 1200, height: 630, alt: "What to Put in a Campaign Solicitor’s Portfolio. By Amy Wiles, Catapult Fundraising." }],
  },
  twitter: {
    card: "summary_large_image",
    title: HEADLINE,
    description: DESCRIPTION,
    images: [`${SITE_URL}${IMG}/social-card.png`],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  headline: HEADLINE,
  description: DESCRIPTION,
  datePublished: DATE,
  dateModified: DATE,
  image: `${SITE_URL}${IMG}/social-card.png`,
  author: { "@type": "Person", name: "Amy Wiles", jobTitle: "Chief Campaign Strategist", url: `${SITE_URL}/our-team`, worksFor: { "@id": `${SITE_URL}/#organization` } },
  publisher: { "@id": `${SITE_URL}/#organization` },
  mainEntityOfPage: `${SITE_URL}/blog/${SLUG}`,
};

function P({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-lg leading-relaxed text-[rgb(var(--ink))]/70">{children}</p>;
}
function H2({ children }: { children: ReactNode }) {
  return <h2 className="mt-12 font-display text-3xl text-[rgb(var(--navy))] sm:text-[34px]">{children}</h2>;
}
function Figure({ src, alt, priority = false }: { src: string; alt: string; priority?: boolean }) {
  return (
    <figure className="mb-5 mt-5 w-full shrink-0 sm:float-right sm:ml-8 sm:w-72 md:w-80">
      <Image src={`${IMG}/${src}`} alt={alt} width={1200} height={800} priority={priority} className="h-auto w-full rounded-xl" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
    </figure>
  );
}

export default function CampaignSolicitorPortfolioPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero eyebrow="Insights" title={HEADLINE} description={DESCRIPTION} />
      <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
        <p className="text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">BY AMY WILES, CATAPULT FUNDRAISING</p>
        <p className="mt-1 text-sm text-[rgb(var(--ink))]/70">Chief Campaign Strategist</p>
        <p className="mt-2 text-sm text-[rgb(var(--ink))]/60"><time dateTime={DATE}>November 30, 2026</time> · 9 min read</p>
        <figure data-article-hero className="mb-6 mt-5 w-full shrink-0 sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl" style={{
            WebkitMaskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
            maskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
          }}>
            <Image src={`${IMG}/hero-portfolio-review.jpg`} alt="A professional reviewing printed documents with a pen" fill priority className="object-cover" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
          </div>
        </figure>
        <div data-source-copy>
        <P>{"During a recent Catapult portfolio review, we pulled up an individual solicitor’s prospect list and looked at the Excel export. The first question was whether the donor notes had come through. They hadn’t, even though the notes were visible in the prospect records."}</P>
        <P>{"As we worked through the list, we started looking at the other information a solicitor would need before making a call. When was the last contact? What had the donor said? What was the giving history? And what amount were we considering asking for?"}</P>
        <P>{"It was a good reminder that a prospect record and a solicitor’s portfolio are not necessarily the same thing. The information may be in your database, but that doesn’t mean the person making the call has it in front of them."}</P>
        <P>{"A campaign solicitor needs more than a prospect’s name and phone number. They need to understand the relationship, know what the organization is hoping to accomplish and have a clear idea of what comes next."}</P>
        <P>{"Here are the things we recommend including in a campaign solicitor’s portfolio."}</P>
        <div className="clear-both" />
        <H2>{"Start with the relationship"}</H2>
        <Figure src="relationship.png" alt="Lead solicitor, relationship connection and team roles." />
        <P>{"Every prospect should have a lead solicitor assigned. Just as important, explain why that person is the right choice."}</P>
        <P>{"Maybe they serve on the same board, have a business relationship or share a personal interest in the organization’s mission. That connection can make a difference when deciding who should open the conversation."}</P>
        <P>{"If others will be involved, spell out their roles. One person might make the introduction, another may explain the campaign and someone else may make the actual request."}</P>
        <P>{"We have seen situations where several people were assigned to a prospect, but nobody was quite sure who was supposed to make the next move. A little clarity up front can prevent that."}</P>
        <P>{"Make sure the solicitor agrees to the assignment and has the time and willingness to work with the prospect. A long list of names looks good on paper, but it doesn't mean much if nobody is making contact."}</P>
        <div className="clear-both" />
        <H2>{"Give the solicitor the donor's history"}</H2>
        <Figure src="donor-history.png" alt="Giving history, donor interests and dated notes." />
        <P>{"Before making a call or arranging a visit, a solicitor should have a good understanding of the donor's relationship with the organization."}</P>
        <P>{"Include a brief giving history, relevant interests and the most useful notes from previous conversations. The date of the last meaningful contact is important, along with any questions the donor asked or information the organization promised to provide."}</P>
        <P>{"For example, if a donor previously asked for more information about a particular program, that should be addressed before the next gift conversation. If they expressed an interest in a specific area of the mission, the solicitor should know that before sitting down with them."}</P>
        <P>{"Keep the summary short enough to read before a meeting. There is no need to hand a volunteer years of database notes and expect them to sort through everything."}</P>
        <P>{"Make sure the information is accurate, too. Donor comments and internal assumptions should be clearly distinguished. If something is outdated or simply speculation, it does not belong in the portfolio."}</P>
        <P>{"The goal is simple. The solicitor should be able to walk into a meeting knowing who the donor is, how they are connected to the organization and what has already been discussed."}</P>
        <div className="clear-both" />
        <H2>{"Include the proposed ask"}</H2>
        <Figure src="proposed-ask.png" alt="Proposed amount and gift-chart level are not a commitment." />
        <P>{"A solicitor should not have to guess what amount the campaign is considering."}</P>
        <P>{"Include the proposed ask, the donor's place on the gift chart and the reasoning behind the recommendation. Giving history, research, the donor's interests and previous conversations can all help determine an appropriate amount."}</P>
        <P>{"Research can provide a useful estimate of capacity, but it does not tell us whether someone is willing to give or whether the timing is right. Those are things the team needs to learn through the relationship."}</P>
        <P>{"Be careful to distinguish a proposed ask from a commitment. A prospect assigned to a $100,000 gift level has not agreed to give $100,000. The same is true of someone who has expressed interest but has not made a firm commitment."}</P>
        <P>{"If a pledge period or recognition opportunity is being considered, include it for internal discussion first. Any recognition arrangements should be confirmed through the organization's approval process before they are promised to a donor."}</P>
        <div className="clear-both" />
        <H2>{"Make the next step clear"}</H2>
        <Figure src="next-step.png" alt="Every next step needs an action, an owner and a target date." />
        <P>{"One of the most common problems we see in campaign portfolios is a next step that simply says \"follow up.\""}</P>
        <P>{"That doesn't tell anyone what needs to happen or when."}</P>
        <P>{"Instead, be specific. Does the solicitor need to arrange an introduction, invite the donor for a visit, send information or schedule a gift conversation?"}</P>
        <P>{"Identify who is responsible and when the action should take place. If a meeting is planned, include what the team hopes to accomplish."}</P>
        <P>{"For an upcoming ask, talk through the roles beforehand. Who will open the conversation? Who will explain the campaign? Who will make the request? Who will handle questions and follow-up?"}</P>
        <P>{"The organization’s staff and volunteer leaders are responsible for the donor relationship and the campaign ask. Campaign counsel can help them prepare, develop an approach and practice the conversation."}</P>
        <P>{"A recent campaign debrief reminded us why this matters. Our team discussed a prospect visit that had ended without a gift request or a scheduled follow-up. The people making the visit had been encouraged to use their judgment about whether the time was right to ask. That was reasonable. The problem was that nobody had settled what would happen next."}</P>
        <P>{"Sometimes a donor needs more time. Sometimes they want additional information. Sometimes the conversation simply doesn't go as planned. That's part of fundraising."}</P>
        <P>{"What matters is that the team leaves with a plan. Who will contact the donor? What needs to be discussed? When should that conversation happen?"}</P>
        <P>{"A good portfolio makes those answers easy to find."}</P>
        <div className="clear-both" />
        <H2>{"Keep the donor's materials separate"}</H2>
        <Figure src="donor-materials.png" alt="Keep the internal portfolio separate from donor materials." />
        <P>{"The portfolio is an internal working document. The materials given to a donor are something else."}</P>
        <P>{"The internal portfolio may include giving history, relationship notes, research, a proposed ask and questions to consider before the meeting."}</P>
        <P>{"The donor's materials should focus on the campaign and the opportunity to support it. Depending on the conversation, that might include the case for support, a campaign overview, program information or a proposal prepared specifically for the donor."}</P>
        <P>{"During one campaign preparation meeting, our team recalled a couple who had worked through printed materials page-by-page during an earlier visit. That detail helped shape the next meeting. Rather than relying entirely on a presentation, the team discussed providing a printed handout with campaign updates that the couple could review afterward."}</P>
        <P>{"It was a small thing, but it mattered."}</P>
        <P>{"Pay attention to how donors like to receive and review information. Some prefer a presentation. Others want something they can take home, share with family or discuss with an advisor."}</P>
        <P>{"Keep internal research, strategy notes and unapproved recognition discussions out of anything intended for the donor. The solicitor should know exactly which materials can be shared."}</P>
        <div className="clear-both" />
        <H2>{"Review portfolios regularly"}</H2>
        <Figure src="review.png" alt="Review progress, update records and replace old copies." />
        <P>{"Once assignments are made, don't let the portfolios sit untouched until the next campaign meeting."}</P>
        <P>{"Set a regular time to review progress with solicitors. Talk about completed visits, what the team learned, prospects who have gone quiet and where additional help is needed."}</P>
        <P>{"Sometimes an introduction is harder to arrange than expected. A donor may have raised a question that requires a staff response. An ask amount may need to change based on a recent conversation."}</P>
        <P>{"Update the portfolio while the details are fresh. Keep one authoritative record and make sure the versions used by solicitors reflect the latest information."}</P>
        <P>{"If you distribute portfolios in Excel or PDF, include the date they were updated. Replace older copies when assignments or plans change."}</P>
        <P>{"Also, be thoughtful about what information you share. Solicitors should have access to the information they need for their assignments, not necessarily the entire campaign prospect list. Use the organization's approved method for sharing donor information."}</P>
        <div className="clear-both" />
        <H2>{"A practical portfolio checklist"}</H2>
        <Figure src="checklist.png" alt="Prepare the relationship, history and ask, and next action." />
        <P>{"Before handing a portfolio to a solicitor, make sure each prospect entry includes:"}</P>
        <ul className="mt-4 list-disc space-y-3 pl-6 text-lg leading-relaxed text-[rgb(var(--ink))]/70">
          <li>{"The correct individual, household or organization name and contact information."}</li>
          <li>{"The lead solicitor and any supporting team members, with their roles clearly defined."}</li>
          <li>{"The relationship connection and relevant donor interests."}</li>
          <li>{"A concise giving history."}</li>
          <li>{"Dated conversation notes, outstanding questions and promises made."}</li>
          <li>{"A proposed ask and gift-chart level, clearly separated from confirmed commitments."}</li>
          <li>{"The next action, the person responsible and a target date."}</li>
          <li>{"Any staff support or approved materials needed for the next step."}</li>
        </ul>
        <P>{"Put the solicitor's name and the portfolio's updated date where they are easy to see. Then take a few minutes to review the assignments together."}</P>
        <P>{"Ask the solicitor if they understand the relationship, feel comfortable with the proposed approach and have what they need to make the next contact. If they don't, work through it before sending them out."}</P>
        <P>{"A good portfolio makes it easier for a volunteer to have a meaningful conversation with a donor. It also helps the campaign team stay organized and make sure no relationship gets lost along the way."}</P>
        <P>{"If your campaign team needs help organizing prospect assignments and preparing solicitors for donor conversations, we'd be glad to talk."}</P>
        <P><a className="underline underline-offset-4 [overflow-wrap:anywhere]" href="https://go.catapultfr.com/meetings/anthonya">{"Schedule a conversation with Catapult Fundraising: https://go.catapultfr.com/meetings/anthonya"}</a></P>
        </div>
        <div className="clear-both" />
      </article>
      <CtaBand />
    </>
  );
}
