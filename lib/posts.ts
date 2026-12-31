// Shared article index. Lives here (not inside app/blog/page.tsx) so the
// homepage, service pages, and any other surface can link to articles
// directly. Before this existed, no page outside /blog linked to a single
// article, which left every post orphaned from the site's important pages.

import { isPostPublished } from "./post-publish";

export interface Post {
  slug: string;
  title: string;
  description: string;
  readTime: string;
  /** Publish date (YYYY-MM-DD), matches the article's JSON-LD datePublished. Drives "latest articles". */
  date: string;
  image: string;
  alt: string;
  /** Answer-library pillars this article supports, used for related links. */
  pillars: string[];
  /** Service pages this article is most relevant to. */
  services: string[];
}

export const POSTS: Post[] = [
{
  "slug": "capital-campaign-budget",
  "title": "How to budget a capital campaign",
  "description": "How to budget a capital campaign: feasibility study, counsel, staff, materials, events, donor software, and stewardship, timed across the campaign phases.",
  "date": "2027-02-10",
  "readTime": "9 min read",
  "image": "/blog/capital-campaign-budget/hero.jpg",
  "alt": "A calculator, a blank budget sheet, a pencil, a coffee cup, and a navy notebook on a planning table",
  "pillars": ["Capital Campaigns", "Feasibility Studies"],
  "services": ["capital-campaign", "feasibility-study"]
},
{
  "slug": "capital-campaign-case-for-support",
  "title": "How to write a capital campaign case for support",
  "description": "How to write a capital campaign case for support: what it is, its parts, how a feasibility study tests the draft, and the mistakes that weaken it.",
  "date": "2027-01-13",
  "readTime": "9 min read",
  "image": "/blog/capital-campaign-case-for-support/hero.jpg",
  "alt": "A draft case for support, a fountain pen, a navy notebook, and a brass paperweight on a planning table",
  "pillars": ["Capital Campaigns", "Feasibility Studies"],
  "services": ["capital-campaign", "feasibility-study"]
},
{
  "slug": "capital-campaign-timeline",
  "title": "Capital campaign timeline: a month-by-month planning guide",
  "description": "A practical capital campaign timeline: feasibility study first, then readiness only if the study recommends it, then planning, the quiet phase, and stewardship.",
  "date": "2026-12-30",
  "readTime": "10 min read",
  "image": "/blog/capital-campaign-timeline/hero.jpg",
  "alt": "A planning table with a blank wall calendar, a gift-chart worksheet, a pencil, and a coffee cup",
  "pillars": [
    "Capital Campaigns",
    "Feasibility Studies"
  ],
  "services": [
    "capital-campaign",
    "feasibility-study"
  ]
},
{
  "slug": "one-mission-two-cases-for-support",
  "title": "One Mission, Two Cases for Support: Talking to Companies and Foundations",
  "description": "Anthony Alonso on tailoring the case for support to companies and foundations: know the funding route, show what is missing, and keep one consistent promise.",
  "date": "2026-12-24",
  "readTime": "6 min read",
  "image": "/blog/one-mission-two-cases-for-support/hero.webp",
  "alt": "A blue wooden door and a red wooden door side by side in a brick wall.",
  "pillars": [
    "Feasibility Studies",
    "Major Gifts"
  ],
  "services": [
    "feasibility-study",
    "capital-campaign"
  ]
},
{
  "slug": "donor-advised-fund-gifts-know-your-donors",
  "title": "Behind Every Donor-Advised Fund Gift Is a Donor. Do You Know Who They Are?",
  "description": "Zina Birmingham on connecting DAF gifts to individual donors, protecting giving history, and building relationships through personal conversations.",
  "date": "2026-12-14",
  "readTime": "6 min read",
  "image": "/blog/donor-advised-fund-gifts-know-your-donors/hero.webp",
  "alt": "A magnifying glass reveals a heart inside a donor gift envelope.",
  "pillars": [
    "Annual Fund",
    "Major Gifts"
  ],
  "services": [
    "telefundraising",
    "mid-level-donor-program"
  ]
},
{
  "slug": "year-end-donor-retention-90-day-plan",
  "date": "2026-12-13",
  "title": "Your Year-End Campaign Is Over. Now What?",
  "description": "Turn December’s first gifts into lasting donor relationships with a 90-day plan for thank-you calls, impact updates and a thoughtful second ask.",
  "readTime": "4 min read",
  "image": "/blog/year-end-donor-retention-90-day-plan/hero-v2.webp",
  "alt": "A handwritten thank-you card in a white envelope surrounded by red envelopes",
  "pillars": [
    "Annual Fund"
  ],
  "services": [
    "telefundraising",
    "mid-level-donor-program"
  ]
},
{
  "slug": "christmas-tamale-fundraising-lessons",
  "date": "2026-12-12",
  "title": "Unwrapping the Secrets of Fundraising: Lessons from a Christmas Tamale",
  "description": "Jeff J. Grandy shares five fundraising lessons from his family's Christmas tamale tradition: patience, mission, teamwork, donor loyalty and a personal touch.",
  "readTime": "4 min read",
  "image": "/blog/christmas-tamale-fundraising-lessons/hero-tamales.jpg",
  "alt": "Golden tamales opened in their corn husks on a tray",
  "pillars": [
    "Major Gifts"
  ],
  "services": [
    "capital-campaign",
    "mid-level-donor-program",
    "telefundraising",
    "planned-giving"
  ]
},
{
  "slug": "2027-capital-campaign-goal-achievable",
  "date": "2026-12-11",
  "title": "Before You Launch: 5 Checks to Know If Your 2027 Capital Campaign Goal Is Achievable",
  "description": "Anthony Alonso’s five checks for a realistic 2027 capital campaign goal: actual need, lead prospects, tax-aware giving options, feasibility interviews and board readiness.",
  "readTime": "12 min read",
  "image": "/blog/2027-capital-campaign-goal-achievable/hero-summit-v2.jpg",
  "alt": "A hiker celebrating at a mountain summit at sunrise",
  "pillars": [
    "Capital Campaigns",
    "Feasibility Studies",
    "Major Gifts"
  ],
  "services": [
    "capital-campaign",
    "board-development"
  ]
},
{
  "slug": "give-get-or-grow-board-fundraising-retreat",
  "date": "2026-12-07",
  "title": "Give, Get or Grow: A Board Fundraising Framework for Your January Retreat",
  "description": "Most board members want to help raise money but aren't always sure what is expected of them. Give, Get or Grow is a practical framework for setting clear fundraising expectations.",
  "readTime": "7 min read",
  "image": "/blog/give-get-or-grow-board-fundraising-retreat/hero-board-retreat.jpg",
  "alt": "Participants discussing plans around a table during a workshop",
  "pillars": [
    "Major Gifts"
  ],
  "services": [
    "board-development",
    "capital-campaign"
  ]
},
{
  "slug": "what-to-put-in-a-campaign-solicitors-portfolio",
  "date": "2026-11-30",
  "title": "What to Put in a Campaign Solicitor’s Portfolio",
  "description": "Amy Wiles on the relationship history, proposed ask and clear next steps every campaign solicitor needs before a donor conversation.",
  "readTime": "9 min read",
  "image": "/blog/what-to-put-in-a-campaign-solicitors-portfolio/hero-portfolio-review.jpg",
  "alt": "A professional reviewing printed documents with a pen",
  "pillars": [
    "Major Gifts"
  ],
  "services": [
    "capital-campaign"
  ]
},
{
  "slug": "mission-before-recognition",
  "date": "2026-11-18",
  "title": "Mission Before Recognition",
  "description": "What donors need to hear before you talk about naming",
  "readTime": "4 min read",
  "image": "/blog/mission-before-recognition/hero-building-plans.jpg",
  "alt": "People reviewing building plans together around a table",
  "pillars": [
    "Major Gifts"
  ],
  "services": [
    "capital-campaign"
  ]
},
{
  "slug": "sustainable-fundraising-diversified-revenue",
  "date": "2026-11-17",
  "title": "Sustainable Fundraising Starts With a Broader Base of Support",
  "description": "Understand where your revenue is vulnerable, build relationships before you need the next gift, and give supporters a reason to stay involved over time.",
  "readTime": "8 min read",
  "image": "/blog/sustainable-fundraising-diversified-revenue/panel-hero.jpg",
  "alt": "Six speakers on the Sustainable Fundraising panel",
  "pillars": [
    "Annual Fund",
    "Major Gifts",
    "Planned Giving"
  ],
  "services": [
    "donor-engagement",
    "legacy-giving"
  ]
},
  {
  "slug": "charitable-gift-annuities-loyal-donors",
  "date": "2026-11-06",
  "title": "Charitable Gift Annuities Start With the Donors You Already Know",
  "description": "Find CGA prospects with Catapult’s donor calling services and explore program setup, investments and administration with Diane Tuntland of Endowment Partners.",
  "readTime": "9 min read",
  "image": "/blog/charitable-gift-annuities-loyal-donors/hero-susan.jpg",
  "alt": "Original presentation photograph portraying Susan, an illustrative CGA donor",
  "pillars": [
    "Planned Giving"
  ],
  "services": [
    "legacy-giving"
  ]
},
  {
    "slug": "dont-ask-at-the-party-cultivation-events-major-donors",
    "date": "2026-10-30",
    "title": "Don’t Ask at the Party: How to Run a Cultivation Event That Builds Major Donors",
    "description": "Anthony R. Alonso on choosing the right guests, making personal invitations, sharing impact and following up after a cultivation event.",
    "readTime": "10 min read",
    "image": "/blog/dont-ask-at-the-party-cultivation-events-major-donors/hero-reception-v2.jpg",
    "alt": "Guests mingling at an indoor reception with refreshments and event staff",
    "pillars": [
      "Major Gifts",
      "Donor Acquisition & Retention"
    ],
    "services": [
      "capital-campaign",
      "donor-engagement"
    ]
  },
  {
    slug: "five-donors-by-10am-mid-level-giving",
    date: "2026-10-24",
    title: "Five Donors by 10 AM: What a Mid-Level Giving Webinar Reminded Me About the Basics",
    description: "Maria Healy on giving every mid-level donor an owner, a year-round cadence, and the Five by Ten habit.",
    readTime: "4 min read",
    image: "/blog/five-donors-by-10am-mid-level-giving/hero-five-by-ten.jpg",
    alt: "An experienced fundraiser smiling on a desk phone, a handwritten list of five donor names beside her",
    pillars: ["Annual Fund", "Donor Acquisition & Retention"],
    services: ["donor-engagement"],
  },
  {
    slug: "is-the-phonathon-dead",
    date: "2026-10-17",
    title: "Is the Phonathon Dead? What Works Now for Calling Programs",
    description: "Anthony R. Alonso on why the traditional phonathon is struggling and what still works in telefundraising.",
    readTime: "8 min read",
    image: "/blog/is-the-phonathon-dead/hero-caller.png",
    alt: "An experienced fundraising caller wearing a headset, smiling while reading a donor record",
    pillars: ["Annual Fund"],
    services: ["annual-fund"],
  },
  {
    slug: "donor-engagement-strategies-mid-level-donors",
    date: "2026-10-17",
    title: "Donor Engagement Strategies That Actually Move Mid-Level Donors",
    description: "Anthony R. Alonso on defining mid-level donors, the touches that build loyalty before the ask, and upgrading donors the right way.",
    readTime: "7 min read",
    image: "/blog/donor-engagement-strategies-mid-level-donors/hero-handwritten-note.png",
    alt: "A fundraiser handwriting a thank-you card at his desk",
    pillars: ["Annual Fund", "Donor Acquisition & Retention"],
    services: ["donor-engagement"],
  },
  {
    slug: "how-to-start-a-planned-giving-program",
    date: "2026-10-17",
    title: "How to Start a Planned Giving Program (Without Waiting for a Planned Giving Director)",
    description: "Anthony R. Alonso on who to ask first, keeping the first conversation simple, and closing and stewarding bequests.",
    readTime: "8 min read",
    image: "/blog/how-to-start-a-planned-giving-program/hero-planned-giving-call.png",
    alt: "A planned giving professional on a phone call at a wooden desk",
    pillars: ["Planned Giving"],
    services: ["legacy-giving"],
  },
  {
    slug: "capital-campaign-lead-gift-prospects",
    date: "2026-10-10",
    title: "Your Donor File Has No $1M Prospects. Now What?",
    description:
      "A strong feasibility study but no $1 million prospects in your database? Anthony Alonso on finding lead gifts outside your file, building the committee, and a gift chart you can raise.",
    readTime: "8 min read",
    image: "/blog/capital-campaign-lead-gift-prospects/hero-reviewing-building-plans.jpg",
    alt: "Three people leaning over architectural plans for a new building",
    pillars: ["Capital Campaigns", "Major Gifts"],
    services: ["capital-campaign"],
  },
  {
    slug: "annual-fund-donor-relationships-lasting-philanthropy",
    date: "2026-10-02",
    title: "The Annual Fund: Where Donor Relationships Become Lasting Philanthropy",
    description:
      "Gwen Paxon on building an annual fund around relationships: clean data, real segmentation, lapsed donors, recurring gifts, pledge follow-through, stewardship, and a path to major and planned gifts.",
    readTime: "13 min read",
    image: "/blog/annual-fund-donor-relationships-lasting-philanthropy/hero-donor-thank-you-call.jpg",
    alt: "An older man smiling as he talks on the phone at home",
    pillars: ["Annual Fund", "Donor Acquisition & Retention"],
    services: ["annual-fund", "donor-engagement"],
  },
  {
    slug: "new-charitable-deduction-2026-donor-conversation",
    date: "2026-09-25",
    title: "A New Tax Incentive, and How to Use It in a Donor Conversation",
    description:
      "Zina Birmingham on the 2026 charitable deduction for donors who don't itemize: what it is, what not to say, which lapsed donors to call first, and where the tax change belongs in the conversation.",
    readTime: "10 min read",
    image: "/blog/new-charitable-deduction-2026-donor-conversation/hero-donor-phone-call.jpg",
    alt: "A smiling older woman with glasses talking on her phone at home",
    pillars: ["Annual Fund", "Donor Acquisition & Retention"],
    services: ["annual-fund", "donor-engagement"],
  },
  {
    slug: "planned-giving-loyalty-jeff-grandy-first-day-podcast",
    date: "2026-09-22",
    title: "Loyalty, Not Wealth: Jeff Grandy on Finding Your Next Legacy Donor",
    description:
      "Jeff Grandy joins The Fund Raising School's First Day podcast to explain why loyalty identifies planned giving prospects better than wealth does, and how to open that first conversation.",
    readTime: "8 min read",
    image: "/blog/planned-giving-loyalty-jeff-grandy-first-day-podcast/first-day-podcast-jeff-grandy.jpg",
    alt: "First Day Podcast episode card featuring Jeff Grandy of Catapult Fundraising, hosted by Bill Stanczykiewicz, Ed.D., of The Fund Raising School",
    pillars: ["Planned Giving"],
    services: ["legacy-giving"],
  },
  {
    slug: "lapsed-donor-reactivation-win-back-your-database",
    date: "2026-09-11",
    title:
      "Only 4% of Your Donor Database Gave This Year. Here’s How to Win the Rest Back.",
    description:
      "Anthony R. Alonso on calculating your active donor rate, segmenting a lapsed donor file, cleaning the data, and running a letter-plus-call reactivation program that reaches people.",
    readTime: "11 min read",
    image: "/blog/lapsed-donor-reactivation/hero-donor-calls.jpg",
    alt: "Experienced development staff speaking with donors on the phone from an office",
    pillars: ["Annual Fund", "Donor Acquisition & Retention"],
    services: ["annual-fund", "donor-engagement"],
  },
  {
    slug: "why-people-give-trust-connection-moment-to-act",
    date: "2026-09-05",
    title: "Why People Give: Trust, Connection, and the Moment to Act",
    description:
      "Amy C. Wiles on why donors rarely give because an organization has a need, and what actually makes someone ready to act on something they already care about.",
    readTime: "8 min read",
    image: "/blog/why-people-give/hero-donor-yes.jpg",
    alt: "A man on a couch celebrating with a raised fist after hearing good news",
    pillars: ["Capital Campaigns", "Fundraising Strategy"],
    services: ["capital-campaign", "donor-engagement"],
  },
  {
    slug: "why-a-feasibility-study-matters-before-a-capital-campaign",
    date: "2026-08-26",
    title: "Why a Feasibility Study Matters Before a Capital Campaign",
    description:
      "Jeff Grandy on why campaigns rarely struggle because the mission is weak, and how a feasibility study tests the goal, the case, the leadership, and the prospect pipeline before you go public.",
    readTime: "8 min read",
    image: "/blog/why-a-feasibility-study-matters/hero-board-meeting.jpg",
    alt: "Nonprofit leadership team in a planning conversation around a conference table before a capital campaign",
    pillars: ["Feasibility Studies", "Capital Campaigns"],
    services: ["capital-campaign"],
  },
  {
    slug: "national-make-a-will-month-planned-giving-conversation",
    date: "2026-08-13",
    title: "National Make a Will Month: The Planned Giving Conversation You Keep Avoiding",
    description:
      "Anthony R. Alonso on why National Make a Will Month is the perfect low-pressure moment to start the bequest conversation, and the two-tier calling model that turns loyal donors into legacy donors.",
    readTime: "6 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/195e3163b35e43c2813bec32cf08e4f6.jpeg",
    alt: "A shaggy, wide-eyed puppy resting its chin on the table next to Monopoly money, looking up at the camera",
    pillars: ["Planned Giving"],
    services: ["legacy-giving"],
  },
  {
    slug: "giving-usa-2026-record-giving-wealth-transfer",
    date: "2026-08-12",
    title: "Giving USA 2026: Record Giving, the Great Wealth Transfer, and the Ask We Keep Avoiding",
    description:
      "Anthony R. Alonso on what Giving USA 2026's record $617.2 billion, a 19.7% jump in bequest giving, and the aging of the Baby Boomer generation mean for nonprofit fundraisers who've stopped asking.",
    readTime: "7 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/37c1fee2-8ec9-4776-997f-51cd02b24659.png",
    alt: "A multigenerational family looking through a photo album together, symbolizing the great wealth transfer in philanthropy",
    pillars: ["Planned Giving", "Fundraising Strategy"],
    services: ["legacy-giving", "donor-engagement"],
  },
  {
    slug: "the-state-of-fundraising-in-nevada",
    date: "2026-08-07",
    title: "The State of Fundraising in Nevada",
    description:
      "Nevada ranks 49th out of 50 states in WalletHub's 2025 Most Charitable States study. What the data actually means for capital campaign strategy.",
    readTime: "5 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/5c32ad35-1e99-4b00-9b7f-38f3069c476e.png",
    alt: "A desert landscape transitioning into a modern city skyline at golden hour, evoking Nevada's growth",
    pillars: ["Fundraising Strategy"],
    services: ["capital-campaign"],
  },
  {
    slug: "how-much-does-a-capital-campaign-cost",
    date: "2026-08-07",
    title: "How Much Does a Capital Campaign Cost?",
    description:
      "What drives capital campaign consulting fees, typical fee structures, and how to think about ROI before you sign a contract.",
    readTime: "5 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/a71dcf44-5db6-48bb-9179-843db4b80626.png",
    alt: "A board member and fundraising consultant reviewing a capital campaign budget and financial charts",
    pillars: ["Capital Campaigns"],
    services: ["capital-campaign"],
  },
  {
    slug: "capital-campaign-donor-engagement-legacy-giving-best-practices",
    date: "2026-07-22",
    title:
      "Capital Campaigns, Mid-Level Donor Engagement, and Legacy Giving: A Best Practices Guide",
    description:
      "Feasibility studies, gift charts, donor upgrade paths, and legacy call scripts, the practical playbook nonprofits use to raise more at every donor level.",
    readTime: "14 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/a5f9279c-f719-4630-a417-9b3588a39175.png",
    alt: "A nonprofit development team reviewing capital campaign, donor engagement, and legacy giving strategy together",
    pillars: ["Capital Campaigns", "Donor Acquisition & Retention", "Planned Giving"],
    services: ["capital-campaign", "donor-engagement", "legacy-giving"],
  },
  {
    slug: "understanding-latino-philanthropy",
    date: "2026-08-12",
    title: "Understanding Latino Philanthropy: Lessons for Nonprofit Fundraisers",
    description:
      "Anthony Alonso on why 'Latinos don't give' is a myth, what the data actually says about Hispanic and Latino giving, and how to frame a case for support that resonates.",
    readTime: "7 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/0aacf9dc-33f6-420d-a5a3-b1b98483dd83.png",
    alt: "A warm multigenerational Latino family gathered together, symbolizing family, community, and generosity",
    pillars: ["Fundraising Strategy"],
    services: ["donor-engagement"],
  },
  {
    slug: "the-ask-ladder-structuring-a-major-gift-solicitation",
    date: "2026-08-12",
    title: "The Ask Ladder: How to Structure a Major Gift Solicitation",
    description:
      "How to build an ask ladder, plan a three-visit solicitation, and frame naming opportunities so major donors say yes.",
    readTime: "6 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/cb138a99-442d-4779-9849-845501a69ef3.png",
    alt: "A fundraising professional presenting an ask ladder chart to a colleague",
    pillars: ["Major Gifts"],
    services: ["capital-campaign"],
  },
  {
    slug: "planning-a-capital-campaign-gift-chart-quiet-phase",
    date: "2026-08-12",
    title: "Planning a Capital Campaign: The Gift Chart and Quiet Phase",
    description:
      "The gift chart math, feasibility study, board participation standard, and quiet-phase discipline behind a successful capital campaign.",
    readTime: "6 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/93175c40-3d98-48bd-b885-9005127752be.png",
    alt: "A campaign steering committee meeting with an architectural rendering of a capital project",
    pillars: ["Capital Campaigns", "Feasibility Studies"],
    services: ["capital-campaign"],
  },
  {
    slug: "growing-your-legacy-society-why-arent-we-asking",
    date: "2026-08-12",
    title: "Growing Your Legacy Society: Why Aren't We Asking?",
    description:
      "Who your best legacy giving prospects really are, the two-step call process that closes bequests, and why loyalty beats wealth every time.",
    readTime: "6 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/96ee0ee1-0dac-47d1-a6c6-f2044a67c885.png",
    alt: "A donor and nonprofit staff member in warm conversation about legacy giving, with a handwritten letter on the table",
    pillars: ["Planned Giving"],
    services: ["legacy-giving"],
  },
  {
    slug: "seven-touchpoints-donor-loyalty-between-asks",
    date: "2026-08-12",
    title: "Seven Touchpoints: Building Donor Loyalty Between Asks",
    description:
      "The low-cost touchpoints, from the 'five by ten' calling habit to digital voicemail drops, that build donor loyalty and quietly upgrade mid-level gifts.",
    readTime: "5 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/38cfee64-edbb-4288-8e20-2687a1044863.png",
    alt: "A fundraising officer writing a handwritten thank-you note, symbolizing donor stewardship",
    pillars: ["Donor Acquisition & Retention"],
    services: ["donor-engagement", "annual-fund"],
  },
  {
    slug: "key-steps-for-soliciting-major-donors",
    date: "2026-08-12",
    title: "Key Steps for Soliciting Major Donors",
    description:
      "Catapult's “four-right rule” for turning long-time supporters into major gift donors: the right person asking the right prospect for the right amount at the right time.",
    readTime: "4 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/25847c17-f9f0-4a0a-958f-c0f9db77bde2.png",
    alt: "Two professionals shaking hands after a successful major gift solicitation meeting",
    pillars: ["Major Gifts"],
    services: ["capital-campaign", "donor-engagement"],
  },
  {
    slug: "how-to-effectively-use-the-phone-today",
    date: "2026-08-07",
    title: "How to Effectively Use the Phone Today",
    description:
      "Anthony R. Alonso on why telefundraising is far from dead, and the two-step, personalized method that lifts gift sizes 25 to 30 percent.",
    readTime: "3 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/bf533301-7515-409e-ac31-57d9e2df3c30.png",
    alt: "A fundraising engagement officer smiling while making a personalized phone call",
    pillars: ["Annual Fund", "Donor Acquisition & Retention"],
    services: ["annual-fund", "donor-engagement"],
  },
  {
    slug: "multi-channel-fundraising-are-you-missing-the-mark",
    date: "2026-08-12",
    title: "Multi-Channel Fundraising — Are You Missing the Mark?",
    description:
      "Anthony Alonso on why digital fundraising alone can't upgrade donors or build a major gift pipeline, and the segmentation, storytelling, and calling strategy that can.",
    readTime: "6 min read",
    image: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/e601e588-b9aa-4027-aa86-0a2a5ec61431.png",
    alt: "Illustration of multiple communication channels, phone, mail, and email, converging toward a single donor",
    pillars: ["Fundraising Strategy", "Annual Fund"],
    services: ["annual-fund", "donor-engagement"],
  },

];

export function publishedPosts(now?: Date): Post[] {
  return POSTS.filter((post) => isPostPublished(post.date, now));
}

export function publishedPost(slug: string, now?: Date): Post | undefined {
  const post = POSTS.find((item) => item.slug === slug);
  if (!post || !isPostPublished(post.date, now)) return undefined;
  return post;
}

export function postsForService(service: string, limit = 3, now?: Date): Post[] {
  return publishedPosts(now).filter((p) => p.services.includes(service)).slice(0, limit);
}

export function postsForPillar(pillar: string, limit = 3, now?: Date): Post[] {
  return publishedPosts(now).filter((p) => p.pillars.includes(pillar)).slice(0, limit);
}

/**
 * Newest published articles first, by publish date. Articles published the same
 * day keep their order in POSTS (newest additions go at the top of the list).
 * Future-dated posts stay out until their publish time.
 */
export function latestPosts(limit?: number, now?: Date): Post[] {
  const sorted = publishedPosts(now).map((p, i) => ({ p, i }))
    .sort((a, b) => b.p.date.localeCompare(a.p.date) || a.i - b.i)
    .map(({ p }) => p);
  return limit ? sorted.slice(0, limit) : sorted;
}
