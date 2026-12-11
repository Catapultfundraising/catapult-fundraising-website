import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";
import { RelatedReading } from "@/components/related-reading";

const SITE_URL = "https://www.catapultfr.com";
const SLUG = "2027-capital-campaign-goal-achievable";
const IMG = `/blog/${SLUG}`;
const HEADLINE = "Before You Launch: 5 Checks to Know If Your 2027 Capital Campaign Goal Is Achievable";
const DESCRIPTION = "Anthony Alonso\u2019s five checks for a realistic 2027 capital campaign goal: actual need, lead prospects, tax-aware giving options, feasibility interviews and board readiness.";

export const metadata = {
  title: { absolute: "2027 Capital Campaign Goal: 5 Readiness Checks | Catapult" },
  description: DESCRIPTION,
  keywords: ["2027 capital campaign goal", "capital campaign goal setting", "campaign readiness", "feasibility study", "capital campaign gift chart"],
  alternates: { canonical: `/blog/${SLUG}` },
  openGraph: {
    type: "article",
    title: HEADLINE,
    description: DESCRIPTION,
    url: `${SITE_URL}/blog/${SLUG}`,
    images: [
      {
        url: `${SITE_URL}${IMG}/social-card-v2.png`,
        width: 1200,
        height: 630,
        alt: "Before You Launch: five checks for your 2027 capital campaign goal, by Anthony R. Alonso",
      },
    ],
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  headline: HEADLINE,
  datePublished: "2026-12-11",
  dateModified: "2026-12-11",
  description: DESCRIPTION,
  image: `${SITE_URL}${IMG}/social-card-v2.png`,
  author: {
    "@type": "Person",
    name: "Anthony R. Alonso",
    jobTitle: "President and CEO",
    url: `${SITE_URL}/our-team`,
    worksFor: { "@id": `${SITE_URL}/#organization` },
  },
  publisher: {
    "@type": "Organization",
    name: "Catapult Fundraising",
    logo: {
      "@type": "ImageObject",
      url: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/3b507e74-308f-4ba5-aaac-554b31247f7e.png",
    },
  },
  mainEntityOfPage: `${SITE_URL}/blog/${SLUG}`,
};

// Same soft-edged, right-floated figure treatment as the Understanding Latino
// Philanthropy article.
const FEATHER = {
  WebkitMaskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
  maskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
  WebkitMaskSize: "100% 100%",
  maskSize: "100% 100%",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
} as const;

function Figure({
  src,
  alt,
  aspect = "aspect-[3/2]",
  priority = false,
}: {
  src: string;
  alt: string;
  aspect?: string;
  priority?: boolean;
}) {
  return (
    <div className="mb-6 w-full shrink-0 sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
      <div className={`relative ${aspect} w-full overflow-hidden rounded-2xl`} style={FEATHER}>
        <Image src={src} alt={alt} fill className="object-cover" sizes="(min-width: 768px) 320px, 100vw" priority={priority} />
      </div>
    </div>
  );
}

function P({ children, className = "mt-4" }: { children: ReactNode; className?: string }) {
  return <p className={`${className} text-lg leading-relaxed text-[rgb(var(--ink))]/70`}>{children}</p>;
}

function H2({ children }: { children: ReactNode }) {
  return <h2 className="mt-12 font-display text-3xl text-[rgb(var(--navy))] sm:text-[34px]">{children}</h2>;
}


const Clear = () => <div className="clear-both" />;


export default function CampaignGoal2027Post() {
 return (<>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
 <PageHero eyebrow="Insights" title={HEADLINE} description="A campaign goal needs support from the research, the donors and the people who will help raise it." />
 <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
 <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
 <p className="mb-6 text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">By Anthony R. Alonso, President &amp; CEO, Catapult Fundraising</p>
 <Figure src={`${IMG}/hero-summit-v2.jpg`} alt="A hiker celebrating at a mountain summit at sunrise" aspect="aspect-[4/3]" priority />
<P>I’ve been in enough campaign planning meetings to know that the goal sometimes gets decided before anyone has really looked at the numbers.</P>
<P>Everyone gets excited about the new building, the expanded programs, or the vision for the organization. The board starts talking about what might be possible. Before long, someone throws out a campaign goal.</P>
<P>I understand the excitement. But enthusiasm doesn’t tell you whether the money is there.</P>
<P>After years of working with organizations on capital campaigns, I’ve learned that the goal needs to come from the research, not the other way around. Before I recommend a number, I want to understand the need, the donor base, and whether the organization’s leadership is prepared to raise the money.</P>
<P>There are a few additional things organizations need to think about heading into 2027. Giving continues to be concentrated among major donors, charitable tax rules changed in 2026, and many boards are trying to decide whether now is the right time to launch a campaign.</P>
<P>Here are five things I’d want every organization to look at before making that decision.</P>
<Clear />
<H2>1. Start with the actual need, not the wish list</H2>
<figure className="my-6 sm:float-right sm:mb-4 sm:ml-8 sm:w-80 md:w-96"><Image src={`${IMG}/need.webp`} alt="Essential needs, operating support and future priorities" width={1536} height={1024} sizes="(min-width: 768px) 384px, 100vw" className="h-auto w-full" /></figure>
<P>I recently presented a campaign proposal to a board where the executive director had provided two different lists of needs.</P>
<P>The first was the immediate need, which came to approximately $26 million. The second was more of a wish list. By the time we met, it had grown to more than $100 million.</P>
<P>One board member joked that we should never ask the executive director for the highest number because the list would just keep growing.</P>
<P>I laughed, but there was a serious point behind the comment.</P>
<P>There’s nothing wrong with thinking big. In fact, organizations need a vision that gets people excited about the future. But you have to separate what the organization needs to do now from everything it would eventually like to do.</P>
<P>In this case, I recommended testing a $30 million campaign. That covered the $26 million in immediate needs, with a few additional million dollars to provide operating support and avoid putting more pressure on the annual budget.</P>
<P>The remaining projects could become future priorities or be added if the campaign research showed there was sufficient interest and support.</P>
<P>Here’s why this matters: donors want to understand what their money will accomplish. They want to know why the project matters, what it will cost, and why it needs to happen now.</P>
<P>If you can’t explain those things in a few sentences, you probably aren’t ready to establish a campaign goal.</P>
<P>There was also an opportunity to bring several priorities together. The organization had three program areas that could benefit from being under one roof. That gave donors with different interests a reason to support the same campaign.</P>
<P>But every piece of the campaign still had to represent a real need. You can’t simply add projects to make the number bigger.</P>
<Clear />
<H2>2. Build your gift chart before you announce the goal</H2>
<figure className="my-6 sm:float-right sm:mb-4 sm:ml-8 sm:w-80 md:w-96"><Image src={`${IMG}/prospects.webp`} alt="Lead gift, credible prospects and top ten gifts" width={1536} height={1024} sizes="(min-width: 768px) 384px, 100vw" className="h-auto w-full" /></figure>
<P>One of the first things I want to see when evaluating a campaign is the gift chart.</P>
<P>A gift chart tells you how many gifts you need at different giving levels to reach your goal. More importantly, it forces you to identify who might actually make those gifts.</P>
<P>Let’s go back to the $30 million example.</P>
<P>The campaign would need a lead gift of approximately $6 million. I would want at least three credible prospects who could make a gift at that level.</P>
<P>From there, I want the board and development team focused on the top ten gifts. My approach is to have approximately three prospects identified for each of those positions on the gift chart.</P>
<P>Why? Because not everyone you approach is going to say yes. Some will decline, some will make a smaller commitment, and others may need more time. You need other prospects ready to step into those conversations.</P>
<P>I also remind boards that you don’t raise $30 million by asking hundreds of people for $10,000.</P>
<P>The largest gifts establish the momentum for a campaign. Someone you approach for $100,000 might decide to give $50,000. That’s still a significant gift, but it means you have to find the difference somewhere else.</P>
<P>This is why I spend so much time on the top of the gift chart. The smaller gifts matter, but they aren’t going to make up for a weak major-gift prospect list.</P>
<P>The national numbers reinforce this. In the Fundraising Effectiveness Project’s 2026 second-quarter report, major and supersize donors accounted for 76.4% of dollars while representing just 2.9% of donors. Those figures describe the report’s nonprofit sample, not capital campaigns specifically. The report estimated that giving increased 6.6% year over year through June while the number of donors declined 1.6%.</P>
<P>For me, the takeaway is pretty straightforward. You need to know who your major donors are and what the opportunity might be.</P>
<P>You don’t need signed commitments before beginning the private phase of a campaign. But you should be able to put credible names next to the largest gifts on your chart. Leadership commitments can then help test the goal before you announce it publicly.</P>
<P>If you can’t identify realistic prospects for your top ten gifts, I’d take another look at the goal before announcing it.</P>
<Clear />
<H2>3. Understand what the 2026 tax changes mean for your donors</H2>
<figure className="my-6 sm:float-right sm:mb-4 sm:ml-8 sm:w-80 md:w-96"><Image src={`${IMG}/tax.webp`} alt="Appreciated stock, multi-year pledges and advisor conversations" width={1536} height={1024} sizes="(min-width: 768px) 384px, 100vw" className="h-auto w-full" /></figure>
<P>The One Big Beautiful Bill Act, signed into law on July 4, 2025, changed several charitable giving rules beginning January 1, 2026.</P>
<P>These changes are worth understanding because they could affect how some of your donors approach their giving in 2027.</P>
<P>There are two changes I would pay particular attention to.</P>
<P>First, donors who take the standard deduction can now deduct up to $1,000 in qualifying cash contributions to eligible charities, or $2,000 for married couples filing jointly. Contributions to donor-advised funds and supporting organizations don’t qualify for this deduction.</P>
<P>This isn’t likely to change the direction of a major capital campaign, but it is worth communicating to your annual fund donors. There may be people who haven’t been able to claim a charitable deduction in the past who now have an opportunity to do so.</P>
<P>The second change is more relevant to major donors who itemize their deductions.</P>
<P>Beginning in 2026, donors who itemize can generally deduct eligible charitable contributions only to the extent their total eligible giving exceeds 0.5% of adjusted gross income. For someone with $200,000 in adjusted gross income, the first $1,000 in charitable contributions would not qualify for a federal deduction under that rule.</P>
<P>There is also a limitation on the value of itemized deductions for taxpayers in the highest tax bracket. For deductions fully affected by that limitation, the federal tax benefit is effectively 35 cents per deductible dollar rather than 37 cents.</P>
<P>On $1 million of otherwise-allowable deductions fully subject to that limit, that is a $20,000 reduction in the federal tax benefit. That example isolates this limitation; the separate charitable floor and other deduction limits still matter.</P>
<P>Why should nonprofit leaders care?</P>
<P>Because some donors may approach their giving differently. Some may choose to bunch several years of charitable contributions into one tax year. Others may use donor-advised funds or consider different ways to structure their gifts.</P>
<P>A lot of donors won’t fully understand the impact until they file their 2026 tax returns in early 2027. That’s right around the time many organizations will be having important campaign conversations.</P>
<P>You should be prepared.</P>
<P>Can your organization accept appreciated stock? Can you accommodate multi-year pledges? Do you understand how donor-advised fund gifts work? Are you familiar with qualified charitable distributions for donors age 70½ and older?</P>
<P>These aren’t questions you want to start figuring out when a major donor is sitting across the table.</P>
<P>In the $30 million campaign example, a $6 million lead commitment might combine $3 million in cash with a documented $3 million future gift from the donor’s estate, subject to the organization’s gift-acceptance and campaign-counting policies. The estate portion is not cash available today, and the commitment itself does not automatically create a current income-tax deduction.</P>
<P>There are different ways to structure a significant gift. The important thing is to have the conversation and understand what the donor is trying to accomplish.</P>
<P>You don’t need to be a tax expert. That’s what the donor’s financial and tax advisors are for. But your organization needs to be prepared to have an informed conversation about giving options.</P>
<Clear />
<H2>4. Don’t treat the feasibility study as a formality</H2>
<figure className="my-6 sm:float-right sm:mb-4 sm:ml-8 sm:w-80 md:w-96"><Image src={`${IMG}/study.webp`} alt="Test the case, hear candid feedback and find campaign leaders" width={1536} height={1024} sizes="(min-width: 768px) 384px, 100vw" className="h-auto w-full" /></figure>
<P>I’ve seen organizations treat the feasibility study as another step they need to complete before they can get to the campaign.</P>
<P>I look at it differently.</P>
<P>The feasibility study is your opportunity to find out whether the campaign is actually going to work before you spend the time and money launching it.</P>
<P>The most important part is the interviews.</P>
<P>These are confidential conversations, generally lasting 30 to 40 minutes, although some take considerably longer. I recently conducted one that lasted an hour and a half. We covered so much ground that it eventually ended with a reception for the client at the mayor’s office.</P>
<P>That’s what happens when you get people talking.</P>
<P>The questions aren’t complicated. Does the case for support make sense? Is the proposed goal realistic? Would you consider making a leadership gift? Where do you see yourself participating in the campaign?</P>
<P>But the answers, and especially the follow-up questions, are where you learn what you really need to know.</P>
<P>People will tell an independent interviewer things they might never say in a board meeting. Sometimes it’s about the campaign. Sometimes it’s about the executive director, the board, or the direction of the organization.</P>
<P>You may hear things you don’t want to hear. That’s okay. Better to hear them before the campaign starts.</P>
<P>I’ve seen feasibility results come back suggesting a campaign in the $20 million to $25 million range. I’ve also seen situations where the research showed the organization could pursue $50 million.</P>
<P>Both are valuable outcomes.</P>
<P>The study should also help you identify:</P>
<ul className="mt-6 list-disc space-y-3 pl-6 text-lg leading-relaxed text-[rgb(var(--ink))]/70">
<li>Donors who may be interested in leadership gifts.</li>
<li>Whether the community understands and supports the organization’s needs.</li>
<li>People who could serve as campaign chair or committee members.</li>
<li>Projects that donors aren’t interested in funding.</li>
<li>Changes the organization needs to make before moving forward.</li>
</ul>
<P>Depending on the size and complexity of the campaign, a few dozen confidential interviews can provide a tremendous amount of insight.</P>
<P>I would much rather have a donor tell me during an interview that the campaign isn’t going to work than hear the same thing eight months after launch.</P>
<P>That’s the value of doing the work upfront.</P>
<Clear />
<H2>5. Be honest about whether your board is ready</H2>
<figure className="my-6 sm:float-right sm:mb-4 sm:ml-8 sm:w-80 md:w-96"><Image src={`${IMG}/board.webp`} alt="Open doors, make introductions and join donor conversations" width={1536} height={1024} sizes="(min-width: 768px) 384px, 100vw" className="h-auto w-full" /></figure>
<P>This is one of the areas I pay particularly close attention to.</P>
<P>A board can be excited about a campaign and still not be prepared to help raise the money.</P>
<P>Those are two very different things.</P>
<P>During a recent board presentation, one retired board member told me that he enjoyed being retired and wasn’t interested in taking weekly trips to ask people for money.</P>
<P>I appreciated his honesty.</P>
<P>That’s exactly the kind of thing you want to know before launching a campaign. Not everyone is going to be comfortable asking for money, and that’s okay. But you need people who are willing to open doors, make introductions, participate in donor conversations, and help secure commitments.</P>
<P>This is one reason I like building a campaign committee through the feasibility process. You can identify people with the interest, capacity, and willingness to help. That committee should include people who can bring relationships to the table, not simply people who hold board titles.</P>
<P>And while consultants can help guide the process, the donor relationship needs to belong to the organization. The ask should come from someone who represents the organization and understands the relationship.</P>
<P>There was another interesting discussion during that same board meeting.</P>
<P>A board member with a banking background raised concerns about donor wealth research. His concern was that if you approach someone for a $500,000 gift and they believe you know how much money they have in the bank, they may become uncomfortable or move their assets somewhere you can’t see them.</P>
<P>I understand the concern. It’s a fair question, and one I hear from time to time.</P>
<P>But I’ve also seen firsthand why understanding a donor’s capacity matters.</P>
<P>When I was serving as board chair of The Salvation Army of Southern Nevada, I met a donor for breakfast to discuss a potential capital campaign gift.</P>
<P>At one point, he asked me what our research showed about his financial capacity.</P>
<P>I told him our research estimated his net worth at approximately $50 million and his giving capacity at $5 million.</P>
<P>He looked at me and said one of those numbers was right and I needed to figure out which one.</P>
<P>I went back to our research team and asked them to take another look. They uncovered additional property and business interests held through LLCs that hadn’t been identified in the initial research. His actual net worth was closer to $150 million.</P>
<P>At our next lunch, I told him which number we’d gotten wrong.</P>
<P>It changed the conversation about what a realistic gift might look like.</P>
<P>I share that story because donor research isn’t about putting a price tag on someone. It’s about doing your homework before you have an important conversation.</P>
<P>We use publicly available information, including property records, tax filings, and other public sources. We aren’t looking to invade someone’s privacy or tell them what they should give.</P>
<P>We’re trying to understand their interests, their capacity, and the opportunity to involve them in something meaningful.</P>
<P>And there’s another important point: major donors generally expect organizations to have done their homework. They want to know that you’ve taken the time to understand them and the work they’re being asked to support.</P>
<P>Good research helps make those conversations more productive.</P>
<Clear />
<H2>Before you announce your campaign goal</H2>
<P>Here’s something I’d suggest doing at your next board meeting.</P>
<P>Ask every board member to write down three people they believe could make a gift at the level of your proposed lead gift.</P>
<P>Not three people they know socially. Three people they believe have the capacity, interest, and potential willingness to make a significant investment in your organization.</P>
<P>Then compare the lists.</P>
<P>If the room struggles to identify those prospects, you may have some work to do before announcing your goal.</P>
<P>That doesn’t mean you shouldn’t have a campaign. It means you need to understand where the opportunities are and what needs to happen before you launch.</P>
<P>I’ve seen organizations accomplish things they initially thought were out of reach. I’ve also seen organizations set goals that were simply too ambitious for their donor base and leadership.</P>
<P>The difference usually comes down to preparation, realistic expectations, and a willingness to listen to what the research is telling you.</P>
<P>A capital campaign is too important to get the goal wrong.</P>
<P>Do the homework first. The announcement can wait.</P>
<Clear />
<H2>Join me January 20</H2>
<P>I’ll be discussing these issues in more detail during a free webinar:</P>
<P>Before You Launch: Is Your Capital Campaign Goal Achievable?</P>
<P>Wednesday, January 20, 2027</P>
<P>11:30 a.m. PT</P>
<P>Register at <Link href="/webinars" className="font-semibold underline">catapultfr.com/webinars</Link>.</P>
<P>If your organization is considering a capital campaign, I also encourage you to take Catapult’s free <Link href="/resources/campaign-readiness-assessment" className="font-semibold underline">Campaign Readiness Assessment</Link>. It takes just a few minutes and can help identify where your organization should focus before moving forward.</P>
<P>This article is for general informational purposes and is not tax or legal advice. Donors should consult their own tax advisors about how changes in tax law may affect their individual circumstances.</P>
<Clear />
<div className="mt-12 border-t border-[rgb(var(--line))] pt-6 text-sm leading-relaxed text-[rgb(var(--ink))]/70">
<p className="font-semibold">Sources</p>
<ul className="mt-3 list-disc space-y-2 pl-5">
<li><a className="underline" href="https://publications.fepreports.org/">Fundraising Effectiveness Project, Q2 2026 report</a> and <a className="underline" href="https://publications.fepreports.org/dollars-by-donor-size/">dollars by donor size</a>.</li>
<li><a className="underline" href="https://www.congress.gov/119/plaws/publ21/PLAW-119publ21.htm">Public Law 119-21</a>, sections 70111, 70424 and 70425.</li>
<li><a className="underline" href="https://www.irs.gov/newsroom/irs-reminder-permanent-charitable-contribution-deduction-begins-for-returns-filed-next-year-for-taxpayers-who-do-not-itemize">IRS: charitable contribution deduction for non-itemizers</a>.</li>
<li><a className="underline" href="https://www.irs.gov/publications/p526">IRS Publication 526</a>, qualified charitable distributions and contribution timing.</li>
</ul>
</div>
<P className="mt-10">Considering a campaign? <Link href="/contact" className="font-semibold underline">Talk with Catapult</Link> about a feasibility study, or <a href="https://go.catapultfr.com/meetings/anthonya" className="font-semibold underline">schedule a conversation with Anthony</a>.</P>
</article>
<RelatedReading postSlugs={["capital-campaign-lead-gift-prospects", "why-a-feasibility-study-matters-before-a-capital-campaign"]} answerLimit={0} />
<CtaBand />
</>
);
}
