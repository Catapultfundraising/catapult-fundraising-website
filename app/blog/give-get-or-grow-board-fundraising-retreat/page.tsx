import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "give-get-or-grow-board-fundraising-retreat";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "Give, Get or Grow: A Board Fundraising Framework for Your January Retreat";
const DESCRIPTION = "Most board members want to help raise money but aren't always sure what is expected of them. Give, Get or Grow is a practical framework for setting clear fundraising expectations.";
const DATE = "2026-12-07";

export const metadata = {
  title: { absolute: "Give, Get or Grow: A Board Fundraising Framework for Your January Retreat | Catapult Fundraising" },
  description: DESCRIPTION,
  keywords: ["board fundraising", "nonprofit board retreat", "give get or grow", "board fundraising expectations"],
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
    images: [{ url: `${SITE_URL}${IMG}/social-card.png`, width: 1200, height: 630, alt: "Give, Get or Grow: A Board Fundraising Framework for Your January Retreat. By Anthony R. Alonso, President & CEO." }],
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
function Figure({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="mb-5 mt-5 w-full shrink-0 sm:float-right sm:ml-8 sm:w-72 md:w-80">
      <Image src={`${IMG}/${src}`} alt={alt} width={1200} height={800} className="h-auto w-full rounded-xl" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
    </figure>
  );
}

export default function GiveGetOrGrowPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero eyebrow="Insights" title={HEADLINE} description={DESCRIPTION} />
      <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
        <p className="text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">By Anthony R. Alonso, President &amp; CEO</p>
        <p className="mt-2 text-sm text-[rgb(var(--ink))]/60"><time dateTime={DATE}>December 7, 2026</time> · 7 min read</p>
        <figure data-article-hero className="mb-6 mt-5 w-full shrink-0 sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl" style={{
            WebkitMaskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
            maskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
          }}>
            <Image src={`${IMG}/hero-board-retreat.jpg`} alt="Participants discussing plans around a table during a workshop" fill priority className="object-cover" sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw" />
          </div>
          <figcaption className="mt-1 text-center text-xs text-[rgb(var(--ink))]/60">Photo: <a className="underline" href="https://unsplash.com/photos/KdeqA3aTnBY">Dylan Gillis / Unsplash</a></figcaption>
        </figure>
        <P>{"Every January, nonprofit boards come back from the holidays ready to tackle a new year. There are new goals, new budgets and usually a conversation about how the board can do more to help with fundraising."}</P>
        <P>{"And then a few months go by. The same three or four board members are making calls, introducing donors and helping staff raise money. Everyone else is busy with their own responsibilities, and fundraising once again falls to the same people."}</P>
        <P>{"We see this all the time in our work with nonprofit organizations. And I don't think the problem is that most board members don't care. In many cases, they simply don't understand what is expected of them."}</P>
        <P>{"They were recruited because they are successful business leaders, have strong community connections or care deeply about the organization's mission. But being a good board member and being an effective fundraising board member are two different things. Too often, nobody explains that difference when someone joins the board."}</P>
        <P>{"At November's "}<a href="https://afplasvegas.org/events/national-philanthropy-day/" className="font-semibold text-[rgb(var(--navy))] underline">AFP Las Vegas National Philanthropy Day</a>{", I joined a panel on board leadership moderated by Stacey Wedding. We talked about board engagement, fundraising and what organizations can do to get more out of their boards."}</P>
        <P>{"One thing was clear: If fundraising is part of the job, board members need to understand that before they agree to serve."}</P>
        <P>{"One approach we use with clients is called Give, Get or Grow. It's a straightforward way to establish expectations without assuming every board member has the same financial resources, connections or comfort level with asking for money."}</P>
        <div className="clear-both" />
        <H2>{"Give, Get or Grow"}</H2>
        <Figure src="framework.webp" alt="Give: Make a gift. Get: Open doors. Grow: Build relationships." />
        <h3 className="mt-6 font-display text-2xl text-[rgb(var(--navy))]">Give</h3>
        <P>{"Every board member should make a personal financial contribution to the organization. The amount should be meaningful to that individual, not dictated by the board."}</P>
        <P>{"What matters is 100 percent participation."}</P>
        <P>{"When a foundation or major donor asks whether the board gives, you want to be able to say yes. It's difficult to ask someone else to make a significant investment in your organization when your own board hasn't made that commitment."}</P>
        <P>{"I've always believed the board chair should take the lead here. Don't send a group email asking everyone to make their annual gift. Have a conversation. Explain why participation matters and give members an opportunity to make a commitment that is meaningful to them."}</P>
        <h3 className="mt-6 font-display text-2xl text-[rgb(var(--navy))]">Get</h3>
        <P>{"This is where board members can make a tremendous difference."}</P>
        <P>{"They may not be professional fundraisers, but they know people. They have business relationships, personal networks and connections in the community that staff may never be able to reach on their own."}</P>
        <P>{"Getting involved might mean securing a sponsorship from their employer, bringing a table of friends to an event, introducing a prospective major donor or helping staff arrange a meeting with someone who could make a significant gift."}</P>
        <P>{"One board we work with established a get expectation of twice each member's personal gift. The specific number isn't necessarily right for every organization. What matters is that the expectation is clear and that each member has a role in helping bring resources through the door."}</P>
        <P>{"Don't leave this open-ended. Give members a specific goal, a list of prospective donors or a number of introductions to work toward. Then have staff help them make it happen."}</P>
        <h3 className="mt-6 font-display text-2xl text-[rgb(var(--navy))]">Grow</h3>
        <P>{"Not everyone is comfortable asking someone for money. That's okay. But there are plenty of other ways board members can help an organization build relationships and find new supporters."}</P>
        <P>{"They can host a small gathering in their home, bring prospective donors to visit a program, introduce the executive director to a business leader or make thank-you calls to donors."}</P>
        <P>{"These activities may not produce an immediate gift, but they can lead to relationships that develop over time."}</P>
        <P>{"The important thing is to be specific about what counts. Growing an organization's network should be a real commitment, not an easy way to avoid the fundraising conversation."}</P>
        <div className="clear-both" />
        <H2>{"Make sure someone is keeping track"}</H2>
        <Figure src="scorecard.webp" alt="Set goals, track activity and review midyear." />
        <P>{"This is where many boards fall short. Organizations talk about fundraising expectations at the beginning of the year, but nobody follows up."}</P>
        <P>{"By the time the annual meeting comes around, it's too late to address the problem."}</P>
        <P>{"We encourage organizations to use individual board member scorecards. Keep track of personal giving, introductions, events attended, prospects engaged and other agreed-upon activities."}</P>
        <P>{"Then review progress halfway through the year. If someone is struggling, find out why and help them get back on track."}</P>
        <P>{"I'd also recommend conducting an annual board assessment. Look at the skills, experience, relationships and community connections represented around the table. Are you recruiting people who can help move the organization forward? Are you bringing in new perspectives? Are you building a board that reflects the community you serve?"}</P>
        <P>{"If you keep recruiting the same types of people and never evaluate how the board is performing, don't be surprised when the results stay the same."}</P>
        <div className="clear-both" />
        <H2>{"Don't lose sight of the mission"}</H2>
        <Figure src="mission.webp" alt="Tell the story, show the work and listen to donors." />
        <P>{"Fundraising can become very transactional, especially when boards are focused on campaign goals, annual budgets and financial targets."}</P>
        <P>{"Board members need to stay connected to the reason they joined in the first place."}</P>
        <P>{"One simple thing organizations can do is start every board meeting with a mission story. Invite a program participant, share the story of a family you've helped or talk about a recent outcome that demonstrates the organization's impact."}</P>
        <P>{"Give board members opportunities to see the work firsthand. Take them on program tours. Introduce them to the people benefiting from the organization's services."}</P>
        <P>{"When board members understand the impact of the work, they become much more effective ambassadors."}</P>
        <P>{"The same principle applies when they meet with donors. A good donor conversation isn't a sales pitch. It's an opportunity to learn what matters to someone, share why the organization's work is important and determine whether there's a connection."}</P>
        <P>{"You don't have to make a complicated presentation. Sometimes the ask really can be two sentences and a question. Then stop talking and listen."}</P>
        <div className="clear-both" />
        <H2>{"What if a board member just isn't engaged?"}</H2>
        <Figure src="engagement.webp" alt="Ask what would help, offer support and revisit fit." />
        <P>{"Before assuming someone has lost interest, have a conversation with them."}</P>
        <P>{"Ask what would make it easier for them to participate. Maybe they don't understand the expectations. Maybe they need more information about the programs or a little training on how to approach prospective donors. Sometimes they simply need to be paired with another board member or a staff person who can help."}</P>
        <P>{"But there also comes a point when you have to be honest. Not everyone is the right fit for every board."}</P>
        <P>{"At the AFP panel, I used a phrase I like: \"Bless and release.\""}</P>
        <P>{"If someone is no longer able or willing to meet the expectations of board service, consider moving them to an advisory council or committee where they can continue supporting the organization without the same responsibilities."}</P>
        <P>{"It's better for the organization and often a relief for the board member."}</P>
        <div className="clear-both" />
        <H2>{"Ten things to put on your January retreat agenda"}</H2>
        <Figure src="retreat.webp" alt="Write it down, coach the board and plan a check-in." />
        <P>{"If you're planning a board retreat this January, here are ten things I'd make sure are on the agenda:"}</P>
        <ol className="mt-5 list-outside list-decimal space-y-3 pl-6 text-lg leading-relaxed text-[rgb(var(--ink))]/70 marker:font-semibold marker:text-[rgb(var(--navy))]">
          <li>{"Put Give, Get or Grow expectations in writing and review them with every board member."}</li>
          <li>{"Establish a goal of 100 percent board giving."}</li>
          <li>{"Set an individual get goal or identify specific prospective donors for each member."}</li>
          <li>{"Define what qualifies as grow activity and how it will be tracked."}</li>
          <li>{"Start every board meeting with a mission story or program update."}</li>
          <li>{"Pair board members with staff or other board members to help cultivate donors."}</li>
          <li>{"Provide basic fundraising training, including how to make a simple ask."}</li>
          <li>{"Schedule a mid-year review of each member's participation."}</li>
          <li>{"Conduct an annual board assessment before beginning the nomination process."}</li>
          <li>{"Have an honest conversation about whether every current board member is still the right fit."}</li>
        </ol>
        <div className="clear-both" />
        <H2>{"How Catapult can help"}</H2>
        <Figure src="readiness.webp" alt="Assess readiness and test your campaign goal." />
        <P>{"At Catapult, we spend a lot of time working with nonprofit boards. Whether we're preparing an organization for a capital campaign, helping develop major gift strategies or working with board members on donor engagement, one thing remains consistent: Successful fundraising requires more than a good development staff. It requires a board that understands its role and is willing to participate."}</P>
        <P>{"If a capital campaign is on your organization's 2027 calendar, take a few minutes to complete our free Campaign Readiness Assessment at "}<Link href="/resources/campaign-readiness-assessment" className="break-words font-semibold text-[rgb(var(--navy))] underline">catapultfr.com/resources/campaign-readiness-assessment</Link>{"."}</P>
        <P>{"And join me on Wednesday, January 20, 2027, at 11:30 a.m. Pacific for the first session in our free webinar series, \"Before You Launch: Is Your Capital Campaign Goal Achievable?\""}</P>
        <P>{"You can register at "}<Link href="/webinars#2027-01-20-anthony" className="break-words font-semibold text-[rgb(var(--navy))] underline">catapultfr.com/webinars</Link>{"."}</P>
        <div className="clear-both" />
      </article>
      <CtaBand heading="Build a board that’s ready to fundraise" description="Talk with us about preparing your board for a campaign or building stronger donor relationships." />
    </>
  );
}
