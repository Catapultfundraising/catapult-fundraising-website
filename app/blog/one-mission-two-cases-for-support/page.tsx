import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "one-mission-two-cases-for-support";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "One Mission, Two Cases for Support";
const SUBTITLE = "Talking to Companies and Foundations";
const DESCRIPTION = "Anthony Alonso on tailoring the case for support to companies and foundations: know the funding route, show what is missing, and keep one consistent promise.";
const DATE = "2026-12-24";
const AUTHOR = "Anthony Alonso";
const AUTHOR_TITLE = "President and CEO";
export const metadata = {
  title: { absolute: "One Mission, Two Cases for Support | Catapult" },
  description: DESCRIPTION,
  keywords: ["case for support", "corporate giving", "foundation grants", "corporate sponsorship", "major gift conversations"],
  alternates: { canonical: `/blog/${SLUG}` },
  authors: [{ name: AUTHOR }],
  openGraph: { type: "article", title: `${HEADLINE}: ${SUBTITLE}`, description: DESCRIPTION,
    url: `${SITE_URL}/blog/${SLUG}`, publishedTime: DATE, modifiedTime: DATE,
    authors: [AUTHOR],
    images: [{ url: `${SITE_URL}${IMG}/social-card.png`, width: 1200, height: 630, alt: "One Mission, Two Cases for Support. By Anthony Alonso, President and CEO." }] },
  twitter: { card: "summary_large_image", title: `${HEADLINE}: ${SUBTITLE}`, description: DESCRIPTION, images: [`${SITE_URL}${IMG}/social-card.png`] },
};
const jsonLd = {
  "@context": "https://schema.org", "@type": "BlogPosting",
  headline: HEADLINE, alternativeHeadline: SUBTITLE, description: DESCRIPTION, datePublished: DATE, dateModified: DATE,
  image: `${SITE_URL}${IMG}/social-card.png`,
  author: { "@type": "Person", name: AUTHOR, jobTitle: AUTHOR_TITLE,
    url: `${SITE_URL}/our-team`, worksFor: { "@id": `${SITE_URL}/#organization` } },
  publisher: { "@id": `${SITE_URL}/#organization` }, mainEntityOfPage: `${SITE_URL}/blog/${SLUG}`,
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
      <Image src={`${IMG}/${src}`} alt={alt} width={1536} height={1024} className="h-auto w-full rounded-xl" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
    </figure>
  );
}

export default function OneMissionTwoCasesArticle() {
  return (<>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <PageHero eyebrow="Insights" title={HEADLINE} description={SUBTITLE} />
    <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
      <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
      <p className="text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">By Anthony Alonso, President and CEO</p>
      <p className="mt-2 text-sm text-[rgb(var(--ink))]/60"><time dateTime={DATE}>December 24, 2026</time> · 6 min read</p>
      <figure data-article-hero className="mb-6 mt-5 w-full shrink-0 sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl" style={{
          WebkitMaskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
          maskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)"
        }}>
          <Image src={`${IMG}/hero.webp`} alt="A blue wooden door and a red wooden door set side by side in an old brick wall." fill priority className="object-cover" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
        </div>
        <figcaption className="mt-1 text-center text-xs text-[rgb(var(--ink))]/60">Photo: <a className="underline" href="https://www.pexels.com/photo/closed-blue-and-red-wooden-doors-350626/" target="_blank" rel="noopener noreferrer">Mike Bird / Pexels</a></figcaption>
      </figure>
<P>{"I’ve interviewed prospective donors who liked an organization and still couldn’t explain the full scope of its work. Once we talked through what it actually did, they began to see opportunities to support programs they hadn’t even known existed."}</P>
<P>{"A company and a foundation may support the same mission, but that doesn’t mean they are looking for the same things. A company may see a connection to its community priorities, workforce needs or corporate values. A foundation may be more interested in removing barriers for a particular population or addressing a specific community need."}</P>
<P>{"The mission doesn’t change. How you explain the opportunity should depend on who’s sitting across the table."}</P>
<div className="clear-both" />
<H2>{"A good reputation can leave too much unexplained"}</H2>
<Figure src="sizzle-and-steak.webp" alt={"The sizzle and the steak: a reason to care and evidence they can trust, built from participant stories, clear outcomes and a workforce connection."} />
<P>{"We saw this with a client helping young people prepare for careers. The interviews showed strong support for the organization and its mission. But there was a disconnect. People who knew the organization didn’t necessarily understand everything it did. Some even wondered whether other nonprofits were already doing similar work."}</P>
<P>{"Once we explained more about the programs and the results they were achieving, the conversation changed. Prospects began to see opportunities they hadn’t recognized before."}</P>
<P>{"I raised this with the team because I felt we needed to do a better job explaining the full scope of the work, particularly as the organization moved toward major gift conversations. Our recommendations included sharing more participant stories, providing clear outcome measures and making a stronger connection between the programs and workforce development."}</P>
<P>{"In a separate interview about the organization’s work, a corporate funder praised the evidence presented in its grant applications. The funder also said the case summary had broadened their understanding of what the organization actually did. That conversation reinforced something I believe strongly: numbers and outcomes matter, but so does helping people understand the lives behind those numbers."}</P>
<P>{"I often talk about needing the sizzle and the steak. Give people a reason to care, along with evidence they can trust. You need both, whether you’re talking to a company or a foundation."}</P>
<div className="clear-both" />
<H2>{"Know which conversation you’re having"}</H2>
<Figure src="funding-routes.webp" alt={"Know the funding route: foundation grants, sponsorships, employee giving and community investment."} />
<P>{"One of the things I have learned is that corporate giving isn’t always as straightforward as it looks. A company may have a foundation, a corporate sponsorship program, employee giving opportunities and community investment initiatives. They may all operate differently, have different decision-makers and follow different timelines."}</P>
<P>{"In the corporate interview I mentioned earlier, the funder’s responsibilities included foundation grants, charitable sponsorships and employee involvement. Before putting a proposal together, we needed to understand which funding route made the most sense, who approved the request and when decisions were made."}</P>
<P>{"A sponsorship proposal can miss the mark entirely if the right opportunity is actually a foundation grant with specific program requirements."}</P>
<P>{"The same homework applies to foundations. Read their funding priorities. Look at the organizations and programs they’ve supported recently. Confirm eligibility and whether they accept unsolicited requests. Don’t assume that because your mission aligns with theirs, your organization automatically qualifies."}</P>
<P>{"And don’t confuse a good relationship with an available gift. In that same corporate interview, the funder spoke positively about the organization but explained that any increase in support would depend on available funding."}</P>
<P>{"I’ve seen organizations mistake enthusiasm for a commitment. They aren’t the same thing. A relationship can get you a conversation, but it cannot create a budget or change a funder’s criteria."}</P>
<div className="clear-both" />
<H2>{"The same program can tell two different stories"}</H2>
<Figure src="two-openings.webp" alt={"Hypothetical example: one program, two openings, a company conversation about workforce development and a foundation conversation about economic opportunity, with the same program, budget and outcomes."} />
<P>{"Consider a hypothetical nonprofit looking to expand career-readiness training, transportation assistance and employment support for young adults."}</P>
<P>{"The program, budget and expected outcomes stay exactly the same. What changes is how the organization introduces the opportunity."}</P>
<P>{"For a company with a workforce-development priority, the conversation might begin this way:"}</P>
<Q>{"“Young adults in our community need a practical path into work, and local employers need prepared applicants. This program will help participants build job skills and connect with employment opportunities. We’d like to explore how your company’s community investment priorities align with that work.”"}</Q>
<P>{"For a foundation focused on economic opportunity, the opening might look a little different:"}</P>
<Q>{"“Young adults facing transportation and financial barriers can struggle to complete training and move into employment. This program combines career preparation with practical support. We are seeking funding to expand access and follow participants’ progress.”"}</Q>
<P>{"Neither version changes the program or promises a different result."}</P>
<P>{"The company conversation may go deeper into employer relationships, workforce needs and opportunities for employee involvement. The foundation conversation may focus more on who faces the barriers, what the support costs and how progress will be measured."}</P>
<P>{"Of course, either funder may want to discuss all of those things. That’s why listening matters. Don’t walk into a meeting assuming you already know what is most important to the person sitting across from you."}</P>
<P>{"Whatever the conversation, connect the request to an approved budget. Be specific about what the funding will make possible, what you will deliver and how you will report the results. Don’t promise jobs or other outcomes you cannot guarantee."}</P>
<div className="clear-both" />
<H2>{"When everyone thinks someone else should pay"}</H2>
<Figure src="show-the-gap.webp" alt={"Show what is still missing: government funding, corporate support, the gap, and philanthropy helping to fill it."} />
<P>{"I recently heard a fundraising colleague describe a challenge with a community-wide initiative. Individual prospects felt companies should be supporting the effort. Some companies, in turn, believed government should be investing more."}</P>
<P>{"Everyone agreed the work was important. The problem was that everyone seemed to think someone else should pay for it."}</P>
<P>{"My advice was to address that concern before the prospect had to raise it. Explain what government funding and corporate support already cover. Then show what’s still missing and how philanthropy can help fill that gap."}</P>
<P>{"I also recommended putting together a short donor kit that included the case for support, frequently asked questions and concrete examples of what additional funding would accomplish. Give people something they can use to explain the need to others, particularly when they have to make the case internally."}</P>
<P>{"This is where broad promises about building a stronger community can fall short. A prospect may agree with everything you’re saying, but if they can’t see what their contribution would actually make possible, they may leave the funding responsibility to someone else."}</P>
<div className="clear-both" />
<H2>{"Getting the case wrong costs more than a meeting"}</H2>
<Figure src="same-promise.webp" alt={"Tailor the talk, keep the promise: right funding route, consistent facts, evidence for claims, deliver and report."} />
<P>{"I’ve seen organizations approach companies with what amounts to a sponsorship package when the company’s foundation is actually interested in funding the program itself. I’ve also seen proposals to foundations spend too much time talking about recognition benefits when the funder really wants to understand who will benefit and what will change."}</P>
<P>{"The result is wasted time and missed opportunities. Staff spend months pursuing requests that were never a good fit. Board members secure meetings but aren’t always prepared to answer the questions funders are likely to ask."}</P>
<P>{"There is another risk when organizations create different versions of their case without keeping the underlying facts consistent. If the promises change depending on who’s receiving the proposal, the organization can find itself in a difficult position after the gift, when it’s time to deliver and report on those commitments."}</P>
<P>{"You can tailor the conversation without changing the promise."}</P>
<P>{"If your work is intended to improve access to employment, explain how. If you’re helping families overcome financial barriers, show what those barriers look like and what your program does to address them. Broader claims about solving community problems need evidence of their own."}</P>
<P>{"A donor should be able to trust what you’re telling them."}</P>
<div className="clear-both" />
<H2>{"Listen before you finish the case"}</H2>
<Figure src="listen-first.webp" alt={"Before you finish the case: one set of facts, one program plan, one budget, and ask who benefits, what support makes possible and why them."} />
<P>{"When I train people to ask for gifts, one of the things I emphasize is how much of the conversation should be spent listening. We sometimes get so focused on making our case that we forget to find out what the donor actually cares about."}</P>
<P>{"The same is true when developing a case for support."}</P>
<P>{"Before finalizing your materials, take a short summary to a few well-matched corporate and foundation prospects. Ask what they understand, what’s missing and what they would need to see before considering a gift. You may discover that something you thought was obvious needs a better explanation."}</P>
<P>{"Keep one approved set of facts, one consistent program plan and one budget. Give your staff and board members the questions to ask, the information they need and a clear plan for following up."}</P>
<P>{"Ultimately, the question is pretty simple. Before your next donor meeting, read your case through the eyes of the person you’re asking."}</P>
<P>{"Can they see who benefits? Do they understand what their support will make possible? And, just as importantly, do they understand why you’re coming to them?"}</P>
<P>{"If you can answer those questions clearly, you’re having a much better fundraising conversation."}</P>
      <div className="clear-both" />
      <aside aria-label="Work with Catapult" className="mt-10 border-t border-[rgb(var(--line))] pt-8">
        <h2 className="font-display text-2xl text-[rgb(var(--navy))]">Build a case for support funders can act on</h2>
        <p className="mt-4 text-lg text-[rgb(var(--ink))]/70">Explore our <Link href="/services/feasibility-study" className="font-semibold underline underline-offset-4">feasibility studies</Link>, where donor interviews test your case before you finalize it, and our <Link href="/services/capital-campaign" className="font-semibold underline underline-offset-4">capital campaign counsel</Link> for preparing staff and board members for funder conversations.</p>
        <a className="mt-5 inline-flex rounded-full bg-[rgb(var(--brass))] px-6 py-3 font-semibold text-[rgb(var(--navy))]" href="https://go.catapultfr.com/meetings/anthonya">Book a conversation with Anthony</a>
        <p className="mt-5 text-lg"><Link href="/contact#contact-form" className="font-semibold text-[rgb(var(--navy))] underline underline-offset-4">Start a conversation</Link></p>
      </aside>
    </article>
    <CtaBand />
  </>);
}
