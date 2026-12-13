import Image from "next/image";
import type { ReactNode } from "react";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";
import { MEETING_LINK } from "@/lib/constants";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "year-end-donor-retention-90-day-plan";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "Your Year-End Campaign Is Over. Now What?";
const SUBTITLE = "A 90-day plan to keep new donors";
const DESCRIPTION = "Turn December’s first gifts into lasting donor relationships with a 90-day plan for thank-you calls, impact updates and a thoughtful second ask.";
const DATE = "2026-12-13";

export const metadata = {
  title: { absolute: "How to Keep New Year-End Donors: A 90-Day Plan | Catapult Fundraising" },
  description: DESCRIPTION,
  keywords: ["year-end fundraising", "first-time donor retention", "donor stewardship", "second gift", "thank-you calls"],
  alternates: { canonical: `/blog/${SLUG}` },
  authors: [{ name: "Anthony R. Alonso" }],
  openGraph: {
    type: "article",
    title: HEADLINE,
    description: DESCRIPTION,
    url: `${SITE_URL}/blog/${SLUG}`,
    publishedTime: DATE,
    modifiedTime: DATE,
    authors: ["Anthony R. Alonso"],
    images: [{ url: `${SITE_URL}${IMG}/social-card-v2.png`, width: 1200, height: 630, alt: "Your Year-End Campaign Is Over. Now What? By Anthony R. Alonso, Catapult Fundraising." }],
  },
  twitter: {
    card: "summary_large_image",
    title: HEADLINE,
    description: DESCRIPTION,
    images: [`${SITE_URL}${IMG}/social-card-v2.png`],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  headline: HEADLINE,
  description: DESCRIPTION,
  datePublished: DATE,
  dateModified: DATE,
  image: `${SITE_URL}${IMG}/social-card-v2.png`,
  author: { "@type": "Person", name: "Anthony R. Alonso", jobTitle: "President & CEO", url: `${SITE_URL}/our-team`, worksFor: { "@id": `${SITE_URL}/#organization` } },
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

export default function YearEndDonorRetentionPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero eyebrow="Insights" title={HEADLINE} description={SUBTITLE} />
      <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
        <p className="text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">BY ANTHONY R. ALONSO, CATAPULT FUNDRAISING</p>
        <p className="mt-1 text-sm text-[rgb(var(--ink))]/70">President & CEO</p>
        <p className="mt-2 text-sm text-[rgb(var(--ink))]/60"><time dateTime={DATE}>December 13, 2026</time> · 4 min read</p>
        <figure data-article-hero className="mb-6 mt-5 w-full shrink-0 sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl" style={{
            WebkitMaskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
            maskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
          }}>
            <Image src={`${IMG}/hero-v2.webp`} alt="A handwritten thank-you card in a white envelope surrounded by red envelopes" fill priority className="object-cover" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
          </div>
        </figure>
        <P>{"During the pandemic, clients kept asking us what they could do for their donors from home. We came up with something we call Five by Ten: pick up the phone and thank five donors by 10 a.m. No ask. Just call to say thank you and see how they’re doing."}</P>
        <P>{"Some of those clients kept making the calls after the pandemic. One told me how easy it was to get caught up in running the organization and forget to talk to the people who supported it. Hearing why they gave changed how that person started the day. It’s where I’d start after a year-end campaign, too."}</P>
        <P>{"The Fundraising Effectiveness Project’s full-year 2025 report puts first-time donor retention at 18.9%, compared with 59.3% for repeat donors. That’s fewer than one in five new donors coming back the following year. If your team worked through December to bring those people in, I’d give their follow-up a spot on the calendar before the next appeal takes it."}</P>
        <div className="clear-both" />
        <H2>{"Before January: Put a name next to the list"}</H2>
        <Figure src="before.webp" alt={"Before January: find first gifts, check for duplicates, and assign an owner."} />
        <P>{"Start the list in December and refresh it after the final gifts are posted. Pull everyone whose first gift came in from October 1 through December 31. You want to know how they came in, what they gave and what they chose to support, if they designated their gift. Check for duplicate records so someone who’s been giving for years doesn’t get welcomed as a stranger."}</P>
        <P>{"Put one person in charge of the list. A board member can make calls and someone in gift processing can run the report, but one person should know who’s been thanked and who’s still waiting."}</P>
        <div className="clear-both" />
        <H2>{"January: Pick up the phone"}</H2>
        <Figure src="january.webp" alt={"January: thank within a week, make five calls, and write a note."} />
        <P>{"Send a personal thank-you within a week of the gift. Don’t wait for January if it comes in earlier. For the calls, start with larger first gifts if you need to, but leave room on the list for people you wouldn’t normally call. A $25 donor may have a very personal reason for choosing you. The amount won’t tell you what that reason is."}</P>
        <P>{"Give your board members five names and a sentence they can actually say: “Hi, I’m on the board, and I wanted to thank you for your first gift. What made you decide to give to us?” Then give the donor time to answer. If you get voicemail, a simple thank-you is plenty."}</P>
        <P>{"When you do reach someone, write down what they tell you about why they gave and how they’d like to hear from you. At Catapult we follow donor conversations with a handwritten note. A couple of lines that pick up on something the person said are enough."}</P>
        <div className="clear-both" />
        <H2>{"February: Send them something worth opening"}</H2>
        <Figure src="february.webp" alt={"February: share the impact, invite a visit, and reply personally."} />
        <P>{"Ask someone who works in the program what happened last month that a donor would be glad to hear about. If someone gave to your food pantry, tell them what the pantry was able to do and use a number your program team can stand behind. It can be a short email from the person who runs the pantry. Leave the donation button off this one."}</P>
        <P>{"If a donor said on the phone that they’d like to see the work in person, invite them to visit. If they came in through an event, call and ask what they thought of it. When someone replies, get back to them. That’s the part I’d protect if the calendar gets tight."}</P>
        <div className="clear-both" />
        <H2>{"March: Invite the next gift where it makes sense"}</H2>
        <Figure src="march.webp" alt={"March: read the notes, invite a second gift, and track who returns."} />
        <P>{"Look at the call notes before you send the March appeal. If someone told you what drew them in, start there. Try something like, “You told me you gave in December because you wanted more kids to have somewhere to go after school. We’re getting ready for the spring session. Would you consider helping us again?”"}</P>
        <P>{"Offer monthly giving to donors who’d welcome that option. Call donors you’ve already had a good conversation with, if they prefer the phone. And if somebody asked you to check back in the fall, write that down and call in the fall. March is your deadline to decide what comes next. The donor doesn’t have a deadline."}</P>
        <P>{"At the end of the month, look at the original list. Who got a thank-you? Who did you actually speak with? What share of those first-time donors made another gift by March 31? Compare that rate with the same group from the previous year, using the same window. Keep the list through year-end so you can see who comes back after March, too."}</P>
        <div className="clear-both" />
        <P>{"If you have time for only one thing this week, put five names beside your phone. Start with somebody who’s never heard from you."}</P>
        <P>{"If a capital campaign is also on your 2027 calendar, you can start with Catapult’s free "}<a href="/resources/campaign-readiness-assessment" className="font-semibold underline underline-offset-4">Campaign Readiness Assessment</a>.</P>
        <p className="mt-10 text-sm italic leading-relaxed text-[rgb(var(--ink))]/60">Source: <a className="underline underline-offset-4" href="https://publications.fepreports.org/archive/2025-q4/retention-by-donor-type/">Fundraising Effectiveness Project, Q4 2025: Retention by Donor Type</a></p>
        <aside aria-label="Work with Catapult" className="mt-10 border-t border-[rgb(var(--line))] pt-8">
          <p className="text-lg text-[rgb(var(--ink))]/70">Want to talk through your plan for keeping more first-time donors?</p>
          <a className="mt-5 inline-flex rounded-full bg-[rgb(var(--brass))] px-6 py-3 font-semibold text-[rgb(var(--navy))]" href={MEETING_LINK}>Book a call with Anthony</a>
        </aside>
      </article>
      <CtaBand />
    </>
  );
}
