import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "donor-advised-fund-gifts-know-your-donors";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "Behind Every Donor-Advised Fund Gift Is a Donor. Do You Know Who They Are?";
const DESCRIPTION = "Zina Birmingham on connecting DAF gifts to individual donors, protecting giving history, and building relationships through personal conversations.";
const DATE = "2026-12-14";
export const metadata = {
  title: { absolute: "DAF Gifts: Know the Donor Behind the Fund | Catapult" },
  description: DESCRIPTION,
  keywords: ["donor-advised funds", "DAF donor stewardship", "donor retention", "soft credit DAF gifts", "mid-level donors"],
  alternates: { canonical: `/blog/${SLUG}` },
  authors: [{ name: "Zina Birmingham" }],
  openGraph: { type: "article", title: HEADLINE, description: DESCRIPTION,
    url: `${SITE_URL}/blog/${SLUG}`, publishedTime: DATE, modifiedTime: DATE,
    authors: ["Zina Birmingham"],
    images: [{ url: `${SITE_URL}${IMG}/social-card.png`, width: 1200, height: 630, alt: "See the donor behind the DAF gift. By Zina Birmingham, Chief Operating Officer." }] },
  twitter: { card: "summary_large_image", title: HEADLINE, description: DESCRIPTION, images: [`${SITE_URL}${IMG}/social-card.png`] },
};
const jsonLd = {
  "@context": "https://schema.org", "@type": "BlogPosting",
  headline: HEADLINE, description: DESCRIPTION, datePublished: DATE, dateModified: DATE,
  image: `${SITE_URL}${IMG}/social-card.png`,
  author: { "@type": "Person", name: "Zina Birmingham", jobTitle: "Chief Operating Officer",
    url: `${SITE_URL}/our-team`, worksFor: { "@id": `${SITE_URL}/#organization` } },
  publisher: { "@id": `${SITE_URL}/#organization` }, mainEntityOfPage: `${SITE_URL}/blog/${SLUG}`,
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
      <Image src={`${IMG}/${src}`} alt={alt} width={1536} height={1024} priority={priority} className="h-auto w-full rounded-xl" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
    </figure>
  );
}


export default function DafDonorArticle() {
  return (<>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <PageHero eyebrow="Insights" title={HEADLINE} description={DESCRIPTION} />
    <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
      <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
      <p className="text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">By Zina Birmingham, Catapult Fundraising</p>
      <p className="mt-1 text-sm text-[rgb(var(--ink))]/70">Chief Operating Officer</p>
      <p className="mt-2 text-sm text-[rgb(var(--ink))]/60"><time dateTime={DATE}>December 14, 2026</time> · 6 min read</p>
      <figure data-article-hero className="mb-6 mt-5 w-full shrink-0 sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl" style={{
          WebkitMaskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
          maskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)"
        }}>
          <Image src={`${IMG}/hero.webp`} alt="A magnifying glass reveals a red heart inside an envelope, symbolizing the donor behind a donor-advised fund gift." fill priority className="object-cover" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
        </div>
      </figure>
<P>{"I came across an Associated Press article today about donors transferring millions of dollars out of several major donor-advised fund (DAF) providers after they suspended grants to the Southern Poverty Law Center following a federal indictment. The organization disputes the allegations."}</P>
<P>{"What I found particularly interesting was that some of the donors moving their funds had never supported the Southern Poverty Law Center. Their concern was about their ability to direct their charitable dollars to the organizations they care about."}</P>
<P>{"It got me thinking about how nonprofit organizations manage their relationships with donors who give through DAFs. How well do we actually know these donors, and are we giving them the same level of attention as those who contribute directly to our organizations?"}</P>
<P>{"When donors contribute to a DAF, they relinquish legal control of those assets to the sponsoring organization. While they can recommend grants, the sponsoring organization has the final say in approving them. This is an important distinction for nonprofits, particularly as more donors choose to manage their charitable giving through DAFs."}</P>
<div className="clear-both" />
<H2>{"Do We Have an Accurate Picture of Our Donors?"}</H2>
<Figure src="giving-history.webp" alt="Connect DAF gifts, keep giving history, and cultivate the donor." />
<P>{"A significant part of my work involves analyzing donor giving histories, evaluating giving patterns and identifying opportunities to increase donor support. The quality and completeness of the data we receive from nonprofit organizations play a significant role in the fundraising strategies we develop."}</P>
<P>{"Let's say a donor has been contributing $500 annually to your organization for ten years. In the eleventh year, she establishes a donor-advised fund and begins recommending annual grants of $2,500."}</P>
<P>{"Depending on how your organization records these gifts, your database may now reflect a lapsed $500 donor and a new institutional funding source contributing $2,500 annually."}</P>
<P>{"In reality, you have a loyal donor who has increased her annual support fivefold."}</P>
<P>{"If these gifts are not connected to her individual donor record, she may be excluded from a mid-level or major gift cultivation program. Worse yet, she may be included in a lapsed-donor campaign and receive an appeal asking her to renew her support."}</P>
<P>{"Imagine receiving that appeal after significantly increasing your annual contribution to an organization you have supported for over a decade."}</P>
<P>{"When we evaluate donors for a fundraising campaign, we look at much more than their most recent gift. We consider their giving frequency, cumulative giving, changes in giving levels and length of support. All of these factors help us determine how to approach a donor and what might be an appropriate ask. Missing several years of DAF contributions could significantly change that recommendation."}</P>
<P>{"The same applies to identifying planned giving prospects. A donor who has established a DAF may already be thinking about the long-term management of their charitable assets. Knowing this could help inform future conversations about their philanthropic goals."}</P>
<div className="clear-both" />
<H2>{"Are We Engaging Our DAF Donors?"}</H2>
<Figure src="engagement.webp" alt="Call to thank, ask what matters, and listen and learn." />
<P>{"When an organization receives a DAF grant and the individual recommending the grant is identified, I would encourage the development team to treat that individual with the same level of attention as any other donor giving at a comparable level."}</P>
<P>{"This goes beyond sending a thank-you letter."}</P>
<P>{"We often talk about the importance of multiple donor touchpoints throughout the year, but I think we need to pay more attention to what those touchpoints actually accomplish."}</P>
<P>{"Sending twelve emails, four newsletters and two appeal letters does not necessarily mean we have engaged a donor eighteen times. We have communicated with them eighteen times."}</P>
<P>{"Some of the most valuable information we learn about donors comes from conversations that don't involve an ask. A personal thank-you call can help us understand why someone supports an organization, what programs they are particularly interested in and what they would like to see the organization accomplish."}</P>
<P>{"In speaking with a donor who gives through a DAF, we may also learn that they have recently retired, sold a business or started involving their children in their philanthropic decisions. Any of these developments could be relevant to how we cultivate that relationship moving forward."}</P>
<P>{"We would not necessarily know any of this by looking at their giving history."}</P>
<P>{"This is also where I see a broader implication of the recent news. If a DAF provider changes its policies or restricts grants to a particular nonprofit, the donor's desire to support that organization may not have changed at all."}</P>
<P>{"An organization that has maintained regular, personal communication with its donors is in a much better position to navigate such a situation. If the only interaction with a donor has been through the sponsoring institution, maintaining that support becomes considerably more difficult."}</P>
<div className="clear-both" />
<H2>{"A Few Things to Consider"}</H2>
<Figure src="checklist.webp" alt="Soft-credit gifts, segment correctly, check retention, steward personally, and respect anonymity." />
<P>{"As DAF giving continues to grow, I would encourage development teams to take a closer look at some of their existing fundraising practices:"}</P>
<P>{"Gift processing. Are DAF grants being soft-credited to the individual donors who recommended them, when that information is available? Make sure your fundraising reports can account for these gifts without double-counting revenue."}</P>
<P>{"Donor segmentation. When pulling data for mid-level, major or planned giving campaigns, are you including contributions made through DAFs in the individual's giving history?"}</P>
<P>{"Donor retention. Review your lapsed-donor file for individuals who may have transitioned to giving through a DAF or another giving vehicle."}</P>
<P>{"Stewardship. Include identifiable DAF donors in your thank-you calling programs, donor feedback initiatives, invitations and other cultivation activities."}</P>
<P>{"Donor identification. Make it easy for donors to notify your organization when they recommend a grant, while respecting the wishes of those who prefer to remain anonymous."}</P>
<P>{"These may seem like relatively minor adjustments to existing processes, but they can have a significant impact on donor retention and revenue growth over time."}</P>
<P>{"I would also encourage development teams to look at how they measure donor retention. If a long-standing supporter transitions from writing a personal check to giving through a DAF, and we can identify that individual, we should be recognizing them as a retained donor."}</P>
<P>{"DAFs offer donors a great deal of flexibility in managing their charitable giving, and nonprofit organizations should continue to encourage and facilitate this method of support."}</P>
<P>{"But as we develop our fundraising strategies, we need to look beyond how a gift was received and focus on the person who made it possible. Knowing who our donors are, understanding why they give and maintaining regular, meaningful conversations with them will always be fundamental to growing and sustaining a donor base."}</P>
      <div className="clear-both" />
      <aside aria-label="Sources" className="mt-10 border-t border-[rgb(var(--line))] pt-6 text-sm text-[rgb(var(--ink))]/70">
        <p>Related sources: <a className="underline underline-offset-4" href="https://apnews.com/article/southern-poverty-law-center-philanthropy-f098f8588f0fe87d47316ca1ab4f9d52">Associated Press reporting on DAF grant suspensions and donor responses, December 14, 2026</a>; <a className="underline underline-offset-4" href="https://www.irs.gov/charities-non-profits/charitable-organizations/donor-advised-funds">IRS overview of donor-advised funds and sponsoring-organization control</a>.</p>
      </aside>
      <aside aria-label="Work with Catapult" className="mt-10 border-t border-[rgb(var(--line))] pt-8">
        <h2 className="font-display text-2xl text-[rgb(var(--navy))]">Build stronger relationships with the people behind the gifts</h2>
        <p className="mt-4 text-lg text-[rgb(var(--ink))]/70">Explore our <Link href="/services/mid-level-donor-program" className="font-semibold underline underline-offset-4">mid-level donor programs</Link> for personal cultivation and our <Link href="/services/telefundraising" className="font-semibold underline underline-offset-4">AF Connect annual fund calling services</Link> for meaningful donor conversations.</p>
        <a className="mt-5 inline-flex rounded-full bg-[rgb(var(--brass))] px-6 py-3 font-semibold text-[rgb(var(--navy))]" href="https://go.catapultfr.com/meetings/anthonya">Book a conversation with Anthony</a>
        <p className="mt-5 text-lg"><Link href="/contact#contact-form" className="font-semibold text-[rgb(var(--navy))] underline underline-offset-4">Start a conversation</Link></p>
      </aside>
    </article>
    <CtaBand />
  </>);
}
