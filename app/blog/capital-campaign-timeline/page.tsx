import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";
import { RelatedReading } from "@/components/related-reading";
import { MEETING_LINK } from "@/lib/constants";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "capital-campaign-timeline";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "Capital campaign timeline: a month-by-month planning guide";
const SUBTITLE = "Feasibility study first, then the phases that follow";
const DESCRIPTION =
  "A practical capital campaign timeline: feasibility study first, then readiness only if the study recommends it, then planning, the quiet phase, and stewardship.";
const DATE = "2026-12-30";
const AUTHOR = "Anthony R. Alonso";

export const metadata = {
  title: { absolute: "Capital Campaign Timeline Planning Guide | Catapult" },
  description: DESCRIPTION,
  keywords: [
    "capital campaign timeline",
    "capital campaign phases",
    "capital campaign planning",
    "quiet phase capital campaign",
    "capital campaign feasibility study",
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
    images: [{ url: `${SITE_URL}${IMG}/hero.jpg`, width: 1152, height: 864, alt: "A planning table with a blank wall calendar, a gift-chart worksheet, a pencil, and a coffee cup" }],
  },
  twitter: {
    card: "summary_large_image",
    title: HEADLINE,
    description: DESCRIPTION,
    images: [`${SITE_URL}${IMG}/hero.jpg`],
  },
};

const FAQS = [
  {
    question: "How long does a capital campaign take?",
    answer:
      "A full Catapult capital campaign typically spans several years: a feasibility study first, then a campaign readiness phase only if the study recommends it, then 3 to 6 months of campaign planning, then a quiet phase of 24 to 36 months, followed by the public phase and stewardship. The quiet phase is the biggest driver of the timeline.",
  },
  {
    question: "What are the phases of a capital campaign?",
    answer:
      "The feasibility study comes first. After the study is delivered, its findings decide whether a campaign readiness phase is needed to close gaps in the case, leadership, prospects, or board. Campaign planning, the quiet phase, the public phase, and stewardship, including pledge fulfillment, follow. The free Campaign Readiness Assessment is a quick self-check you can take anytime. It is not the readiness phase, and it does not replace the feasibility study.",
  },
  {
    question: "How long is the quiet phase of a capital campaign?",
    answer:
      "The quiet phase typically runs 24 to 36 months. That is when leadership and major gifts are solicited privately. The common benchmark is to have 70 to 80 percent or more of the goal committed before going public.",
  },
  {
    question: "When should a nonprofit announce a capital campaign?",
    answer:
      "Announce once the quiet phase has reached the 70 to 80 percent threshold and the organization is ready: materials done, staff able to handle inbound volume, and the public-phase calling program staffed and trained.",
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

function P({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-lg leading-relaxed text-[rgb(var(--ink))]/70">{children}</p>;
}
function Q({ children }: { children: ReactNode }) {
  return <blockquote className="mt-4 border-l-4 border-[rgb(var(--brass))] pl-5 text-lg italic leading-relaxed text-[rgb(var(--ink))]/80">{children}</blockquote>;
}
function H2({ children }: { children: ReactNode }) {
  return <h2 className="mt-12 font-display text-3xl text-[rgb(var(--navy))] sm:text-[34px]">{children}</h2>;
}
function Figure({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="mb-5 mt-5 w-full shrink-0 sm:float-right sm:ml-8 sm:w-72 md:w-80">
      <Image src={`${IMG}/${src}`} alt={alt} width={1200} height={800} className="h-auto w-full rounded-xl" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
    </figure>
  );
}
function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-lg leading-relaxed text-[rgb(var(--ink))]/70">
          <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[rgb(var(--brass))]" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

const PHASE_ROWS = [
  ["Feasibility study", "About 3 months of interviews, then 4 weeks to the report. Larger multi-market studies can run closer to 5 months.", "Confidential interviews test the case, leadership, and prospect capacity. The report confirms or corrects the goal and decides whether a readiness phase is needed."],
  ["Campaign readiness", "Only if the study recommends it", "Close the gaps the study found in the case, leadership, prospects, board, or other conditions the campaign depends on."],
  ["Campaign planning", "3 to 6 months", "Research and assign prospects, build the gift chart, finish materials, and recruit and train the Campaign Committee."],
  ["Quiet phase", "24 to 36 months", "Board gifts first, then leadership and major gifts from the top of the chart down. Aim for 70 to 80 percent or more committed before going public."],
  ["Public phase", "After the quiet-phase threshold", "Announce and reach the wider constituency. This phase raises the remaining 10 to 20 percent of the goal and widens the donor base."],
  ["Closing and stewardship", "Through pledge fulfillment", "Collect pledges, recognize donors, report progress, and keep campaign donors engaged. Pledges are often paid over 3 to 5 years."],
];

const MONTH_ROWS = [
  ["Months 1–4", "Feasibility study", "Approve the interview list and materials. Complete confidential interviews. No solicitation during the study. Interviews generally take about three months, and the report follows within four weeks."],
  ["After the report", "Study findings", "Receive the written report and board presentation. The findings decide whether a readiness phase is needed, or whether the organization can move to planning, revise the goal, or phase the project."],
  ["Only if recommended", "Campaign readiness", "Close the gaps the study found: case, leadership, prospects, board, and the other conditions the study named. This phase is not automatic."],
  ["Then 3–6 months", "Campaign planning", "Build the gift chart from named prospects. Finish the case and materials. Recruit and train the chair and committee. Secure board commitments."],
  ["Year 2 onward", "Quiet phase", "Solicit from the top of the chart down. Track committed, asked, and outstanding gifts. Do not go public to manufacture momentum."],
  ["After 70–80%+", "Public phase", "Announce only when the chair and steering committee confirm the threshold and operational readiness. Staff the public-phase calling program."],
  ["After the goal is pledged", "Stewardship", "Collect multi-year pledges, recognize donors, and keep campaign donors in the annual fund. A pledged goal is not cash in hand."],
];

export default function CapitalCampaignTimelinePost() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero eyebrow="Insights" title={HEADLINE} description={SUBTITLE} />
      <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
        <p className="text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">BY ANTHONY R. ALONSO, CATAPULT FUNDRAISING</p>
        <p className="mt-1 text-sm text-[rgb(var(--ink))]/70">President &amp; CEO</p>
        <p className="mt-2 text-sm text-[rgb(var(--ink))]/60"><time dateTime={DATE}>December 30, 2026</time> · 10 min read</p>
        <figure data-article-hero className="mb-6 mt-5 w-full shrink-0 sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl" style={{
            WebkitMaskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
            maskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
          }}>
            <Image src={`${IMG}/hero.jpg`} alt="A planning table with a blank wall calendar, a gift-chart worksheet, a pencil, and a coffee cup" fill priority className="object-cover" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
          </div>
        </figure>
        <P>Boards often ask for a capital campaign timeline before they have agreed on the project, the prospect list, or even whether the goal is real. I understand the impulse. Construction calendars, board terms, and fiscal years all push people to put dates on a wall. A date is not a plan. The useful timeline is the sequence of capital campaign phases, with enough room in each phase for the conversations that cannot be rushed.</P>
        <P>The feasibility study comes first. After the study is delivered, its findings decide whether a campaign readiness phase is needed at all. If it is, that phase closes the gaps the study found. Campaign planning, the quiet phase, the public phase, and stewardship follow. If you want the short version of how those phases work, start with <Link href="/answers/how-do-you-plan-and-conduct-a-capital-campaign" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">how to plan and conduct a capital campaign</Link>. If you want the duration question on its own, see <Link href="/answers/how-long-does-a-capital-campaign-take" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">how long a capital campaign takes</Link>. This guide puts those answers on a calendar a board can actually use.</P>
        <P>I am not going to invent a tidy 18-month campaign. A full Catapult campaign typically spans several years. The single biggest driver is the quiet phase, because major gift cultivation cannot be compressed without damaging the relationships the campaign depends on. Organizations that skip or shorten that phase typically fall short of the goal or wear out donors they will need again.</P>
        <Q>The feasibility study comes first. Readiness is not a step in front of it.</Q>
        <div className="clear-both" />

        <H2>The capital campaign timeline at a glance</H2>
        <Figure src="phase-sequence-v2.webp" alt="Campaign phases: feasibility study first, then campaign readiness only if the study recommends it, then planning, quiet phase, public phase, and stewardship." />
        <P>Use this table as the planning frame. The ranges match what Catapult already publishes on the feasibility study page and the campaign answer pages. Your calendar will move inside those ranges. It should not pretend the ranges do not exist.</P>
        <div className="clear-both" />
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[rgb(var(--line))]">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-[rgb(var(--navy))] text-[rgb(var(--paper))]">
              <tr>
                <th className="px-4 py-3 font-semibold">Phase</th>
                <th className="px-4 py-3 font-semibold">Typical duration</th>
                <th className="px-4 py-3 font-semibold">What the months are for</th>
              </tr>
            </thead>
            <tbody>
              {PHASE_ROWS.map((row) => (
                <tr key={row[0]} className="border-t border-[rgb(var(--line))] bg-white">
                  <td className="px-4 py-3 font-semibold text-[rgb(var(--navy))]">{row[0]}</td>
                  <td className="px-4 py-3 text-[rgb(var(--ink))]/75">{row[1]}</td>
                  <td className="px-4 py-3 text-[rgb(var(--ink))]/75">{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="clear-both" />

        <H2>A month-by-month planning view</H2>
        <Figure src="month-bars-v2.webp" alt="Planning sequence: feasibility study in months 1 to 4, planning for 3 to 6 months, and a quiet phase of 24 to 36 months. Readiness happens only if recommended. The public phase follows 70 to 80 percent or more committed, and stewardship follows the pledged goal." />
        <P>The first year is where a board can actually mark months on a calendar. After that, the quiet phase is measured in years, not in a promise that every lead gift will close on a first visit. Treat the months below as a planning sequence, not a guarantee. A multi-market feasibility study can stretch the front of the calendar. A quiet phase that cannot get time with the top of the gift chart will stretch the middle.</P>
        <div className="clear-both" />
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[rgb(var(--line))]">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-[rgb(var(--navy))] text-[rgb(var(--paper))]">
              <tr>
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Phase</th>
                <th className="px-4 py-3 font-semibold">Planning focus</th>
              </tr>
            </thead>
            <tbody>
              {MONTH_ROWS.map((row) => (
                <tr key={row[0]} className="border-t border-[rgb(var(--line))] bg-white">
                  <td className="px-4 py-3 font-semibold text-[rgb(var(--navy))]">{row[0]}</td>
                  <td className="px-4 py-3 text-[rgb(var(--ink))]/75">{row[1]}</td>
                  <td className="px-4 py-3 text-[rgb(var(--ink))]/75">{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="clear-both" />

        <H2>Phase 1: the feasibility study</H2>
        <Figure src="feasibility-timing-v2.webp" alt="Feasibility study timing: about 3 months of interviews, a written report within 4 weeks, and closer to 5 months for multi-market studies." />
        <P>A <Link href="/services/feasibility-study" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">capital campaign feasibility study</Link> is a set of confidential interviews with the people whose support the campaign depends on. It tests whether the case resonates, whether leadership will give and ask, whether top prospects are ready to consider lead gifts, and whether the goal holds up against real capacity. There is no solicitation during the study, so relationships are protected while the truth comes out.</P>
        <P>Interviews generally take about three months, and the written report follows within four weeks of the final interview. Larger studies covering multiple markets can run closer to five months end to end. Catapult typically conducts up to 60 interviews, in conversations of about 30 to 40 minutes, in person, by video, or by phone. The output is a written report with a confirmed or corrected goal, a draft gift chart, and a recommended timeline. For why this step comes first, read <Link href="/blog/why-a-feasibility-study-matters-before-a-capital-campaign" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">why a feasibility study matters before a capital campaign</Link>.</P>
        <P>If the study number comes in short of the project cost, the honest responses are to phase the project, extend the timeline, revisit the capital budget, or spend time building the donor base and then retest. Announcing the original number anyway is how campaigns stall in public.</P>
        <Checklist items={[
          "Build the interview list with wealth and affinity indicators, and approve it before invitations go out.",
          "Approve the case summary, invitation letter, and FAQs before a single interview is scheduled.",
          "Keep solicitation out of the study. The interview is for candor, not a gift.",
          "Present findings live to the board, including a recommended goal and gift-chart scenarios.",
          "Decide launch, revise, phase, or prepare further before any public date is set.",
          "Use the findings to decide whether a campaign readiness phase is needed. Do not assume it is.",
        ]} />
        <div className="clear-both" />

        <H2>Campaign readiness, only if the study recommends it</H2>
        <Figure src="readiness-only-v2.webp" alt="Campaign readiness happens only if the study recommends it, to close gaps in the case, leadership, prospects, or board." />
        <P>Readiness is not a step before the feasibility study, and it is not a fixed phase that every campaign runs. The study comes first. After the report is delivered, the findings decide whether a readiness phase is needed. If the study finds gaps in the case, leadership, prospects, board, or the other conditions the campaign depends on, a readiness phase closes those gaps before campaign planning. If the study does not recommend that work, the campaign moves on without it.</P>
        <P>The free online <Link href="/resources/campaign-readiness-assessment" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">Campaign Readiness Assessment</Link> is a quick self-check you can take anytime. It grades what your team already knows. It is not the readiness phase, and it does not replace the feasibility study. See <Link href="/answers/is-my-nonprofit-ready-for-a-capital-campaign" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">how to tell whether a nonprofit is ready</Link>.</P>
        <Checklist items={[
          "Wait for the study report before deciding whether a readiness phase is needed.",
          "If the study recommends readiness work, close the gaps it named: case, leadership, prospects, and board.",
          "Do not treat the free Campaign Readiness Assessment as that phase, or as a substitute for the study.",
          "Move to campaign planning only after the study, and after any readiness work the study recommended.",
        ]} />
        <div className="clear-both" />

        <H2>Campaign planning, 3 to 6 months</H2>
        <Figure src="planning-checklist-v2.webp" alt="Planning checklist: assign prospects, build the gift chart from named prospects, finish the case and materials, train the chair and committee, and secure board commitments first." />
        <P>Planning turns the study into a blueprint over a focused 3 to 6 month runway. Prospects are researched, rated, and assigned. The gift chart is built against named prospects rather than aspiration. The case statement and campaign materials are finalized, and the Campaign Chair and Steering Committee are recruited and trained before they make a single ask. Skipping or compressing this phase is one of the ways campaigns go wrong in the first year: volunteers ask without a gift chart, a dollar range, or training.</P>
        <P>The chart is a readiness test. If the goal requires three gifts at the top level and you can name one plausible prospect for the first, the goal is not yet real. Build the chart during planning, then track solicitations against it through the quiet phase. Our <Link href="/resources/gift-chart-calculator" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">gift chart calculator</Link> is a useful way to see the math. The study is what tells you whether your donors can fill it. For the quiet-phase discipline that follows, see <Link href="/blog/planning-a-capital-campaign-gift-chart-quiet-phase" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">planning a capital campaign gift chart and quiet phase</Link>.</P>
        <Checklist items={[
          "Research, rate, and assign prospects before volunteer asks begin.",
          "Build the gift chart from named prospects, with the chart reaching the goal by the end of the major gift levels.",
          "Finish the case statement, campaign materials, and recognition plan.",
          "Recruit a chair and committee who will make their own gifts and personally ask others.",
          "Train solicitors before the first visit, including the dollar range and the purpose of the ask.",
          "Secure board commitments before outside prospects are asked.",
        ]} />
        <div className="clear-both" />

        <H2>Phase 3: the quiet phase, 24 to 36 months</H2>
        <Figure src="quiet-public-v2.webp" alt="Quiet phase: 70 to 80 percent or more of the goal committed before going public. Public phase: the remaining 10 to 20 percent." />
        <P>The quiet phase, sometimes called the silent phase, is where the campaign is won. Over roughly 24 to 36 months, the Campaign Chair, Steering Committee, and staff solicit leadership and major gifts from individuals, foundations, and corporations, privately, before any public announcement. Solicitations start with the board and move down the gift chart from the top, because the size of the first gifts sets the ceiling for everything after them. The full explanation is in <Link href="/answers/what-is-the-quiet-phase-of-a-capital-campaign" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">what the quiet phase of a capital campaign is</Link>.</P>
        <P>Twenty-four to thirty-six months is typical, and the variable is rarely the number of prospects. It is calendar access to the top of the chart. Leadership prospects travel, sit on other boards, and have their own giving cycles, so a single lead gift conversation can take months to arrange and more than one meeting to close. Plan the timeline from the top of the chart down. Any schedule that assumes every lead gift closes on the first ask is a wish, not a plan.</P>
        <P>The common benchmark is to have 70 to 80 percent or more of the goal committed before going public. That is not a superstition. A public launch is an act of social proof. Asking the broader community to fund an uncertain goal from near zero invites the question of why the people closest to the organization have not stepped up. Watch for trouble: the top of the chart still open a year in, asks made without a dollar range, incomplete board giving, or talk of a public launch to create momentum.</P>
        <Checklist items={[
          "Ask the board first, and aim for full board participation early.",
          "Sequence solicitations from the top of the gift chart down.",
          "Prepare every ask with the right pairing, a dollar range, a purpose, and a rehearsed conversation.",
          "Hold committee meetings that review assignments, not just names.",
          "Track committed, asked, and outstanding gifts against the chart every month.",
          "Keep the annual fund and mid-level donors engaged so the broader base does not go quiet while major gifts are underway.",
          "Go public only after the chair and steering committee confirm the 70 to 80 percent threshold.",
        ]} />
        <div className="clear-both" />

        <H2>Phase 4: the public phase</H2>
        <Figure src="public-phase-v2.webp" alt="Public phase: the remaining 10 to 20 percent of the goal, after materials are done and the calling program is staffed." />
        <P>Once the quiet phase reaches its threshold, the campaign is announced and opened to the wider community: alumni, parents, grateful patients, members, congregants, and subscribers. Catapult runs this phase by phone with trained Engagement Officers. The public phase raises the remaining 10 to 20 percent of the goal and brings in many first-time campaign donors who become the base for future giving.</P>
        <P>Readiness here is operational as well as financial. Are the materials done, is the website ready, can staff handle inbound volume, and is the calling program staffed and trained? Catapult starts the public phase only when the chair and steering committee confirm both the dollar threshold and that readiness. Treating the public phase as an afterthought, handed off without the same discipline as the quiet phase, is one of the mistakes that leaves a campaign short after the leadership gifts are in. See <Link href="/services/capital-campaign" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">how Catapult runs capital campaign consulting</Link> from the study through public-phase calling.</P>
        <Checklist items={[
          "Confirm the quiet-phase threshold and operational readiness before setting an announcement date.",
          "Prepare public materials, the campaign site, and staff coverage for inbound questions.",
          "Staff and train the public-phase calling program before the announcement, not after.",
          "Use personalized ask amounts rather than a single generic request.",
          "Thank and record first-time campaign donors so they can be stewarded into the annual fund.",
        ]} />
        <div className="clear-both" />

        <H2>Closing, pledge fulfillment, and stewardship</H2>
        <Figure src="stewardship-v2.webp" alt="After the goal: campaign gifts are usually pledged over 3 to 5 years. A pledged goal is not cash in hand." />
        <P>A campaign is not finished when the goal is pledged. Multi-year pledges have to be collected, donors recognized, and progress reported back to the people who made the project possible. Campaign gifts are usually pledged over three to five years, so a fully subscribed goal is not cash in hand on announcement day. Model the pledge payment schedule against the construction draw schedule before you commit to a project timeline, and plan for attrition rather than assuming full collection.</P>
        <P>Stewardship is the fifth phase: collecting pledges, recognizing donors, and keeping the relationships the campaign built so they carry into the annual fund and the next campaign. Organizations that steward well keep campaign donors giving after the project is funded. Organizations that go silent after the announcement spend the next campaign rebuilding trust they already had.</P>
        <Checklist items={[
          "Put every pledge on a payment schedule and assign someone to follow up before a payment is missed.",
          "Match pledge cash flow to project costs so construction is not waiting on gifts that arrive later.",
          "Recognize donors as promised, and report project progress to the people who funded it.",
          "Invite campaign donors into annual giving instead of treating the campaign gift as the end of the relationship.",
          "Close the campaign formally only when pledges, recognition, and reporting are in motion, not merely when the goal is announced.",
        ]} />
        <div className="clear-both" />

        <H2>Where timelines slip</H2>
        <P>The slips I see most often are not mysterious. A goal is announced before it is tested. Planning is compressed, so volunteers ask without a chart or training. Outside solicitations start before the board has given. The quiet phase is cut short because someone wants a public launch to create momentum. The public phase is treated as leftover work. Any one of those choices can add months later, usually in the most expensive place: stalled leadership gifts and a public that has already been asked to believe a number the insiders have not funded.</P>
        <P>A slower start is often the faster campaign. The study and the planning months are what make the quiet phase honest. The quiet phase is what makes the public announcement credible. Stewardship is what makes the next campaign possible.</P>
        <div className="clear-both" />

        <H2>A free January webinar and a readiness check</H2>
        <P>If your board is looking at a 2027 campaign, start with the goal question before you lock a calendar. On Wednesday, January 20, 2027, from 11:30 to 12:30 PT, I am leading a free webinar, <Link href="/webinars" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">Before You Launch: Is Your Capital Campaign Goal Achievable?</Link>. The 2027 webinars are free, and each is CFRE-approved for 1 point. The free <Link href="/resources/campaign-readiness-assessment" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">Campaign Readiness Assessment</Link> is a quick self-check you can take anytime. It does not replace the feasibility study.</P>
        <aside className="mt-6 rounded-2xl border border-[rgb(var(--line))] border-l-4 border-l-[rgb(var(--brass))] bg-white p-6">
          <p className="text-lg leading-relaxed text-[rgb(var(--ink))]/70">A quick self-check you can take anytime. The report card scores seven areas and names the biggest risk to the campaign you are considering. It is not the readiness phase, and it does not replace a feasibility study.</p>
          <p className="mt-4"><Link href="/resources/campaign-readiness-assessment" className="font-semibold text-[rgb(var(--navy))] underline underline-offset-4">Open the Campaign Readiness Assessment</Link></p>
        </aside>
        <div className="clear-both" />

        <H2>Questions about the capital campaign timeline</H2>
        <dl className="mt-6 space-y-8">
          {FAQS.map((faq) => (
            <div key={faq.question}>
              <dt className="font-display text-2xl text-[rgb(var(--navy))]">{faq.question}</dt>
              <dd className="mt-3 text-lg leading-relaxed text-[rgb(var(--ink))]/70">{faq.answer}</dd>
            </div>
          ))}
        </dl>

        <aside aria-label="Work with Catapult" className="mt-10 border-t border-[rgb(var(--line))] pt-8">
          <h2 className="font-display text-2xl text-[rgb(var(--navy))]">Talk through your campaign calendar</h2>
          <p className="mt-4 text-lg text-[rgb(var(--ink))]/70">Tell us the project, the goal you are considering, and the dates your board is working toward. We will help you see which phase you are actually in.</p>
          <a className="mt-5 inline-flex rounded-full bg-[rgb(var(--brass))] px-6 py-3 font-semibold text-[rgb(var(--navy))]" href={MEETING_LINK}>Book a conversation with Anthony</a>
          <p className="mt-5 text-lg"><Link href="/contact#contact-form" className="font-semibold text-[rgb(var(--navy))] underline underline-offset-4">Start a conversation</Link></p>
        </aside>
      </article>
      <RelatedReading
        heading="Campaign planning pages that belong next to this timeline."
        postSlugs={[
          "why-a-feasibility-study-matters-before-a-capital-campaign",
          "planning-a-capital-campaign-gift-chart-quiet-phase",
          "2027-capital-campaign-goal-achievable",
        ]}
        answerSlugs={[
          "how-do-you-plan-and-conduct-a-capital-campaign",
          "how-long-does-a-capital-campaign-take",
          "what-is-the-quiet-phase-of-a-capital-campaign",
          "is-my-nonprofit-ready-for-a-capital-campaign",
        ]}
      />
      <CtaBand />
    </>
  );
}
