export interface LocationFaq {
  question: string;
  answer: string;
}

export interface LocationProof {
  title: string;
  body: string;
  href: string;
  label: string;
}

export interface LocationPageData {
  slug: string;
  path: string;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  heroDescription: string;
  intro: string[];
  areaServed: string[];
  officeName: string;
  addressLines: string[];
  streetAddress?: string;
  addressLocality: string;
  addressRegion: string;
  postalCode?: string;
  proofHeading: string;
  proofIntro: string;
  proof: LocationProof[];
  faqs: LocationFaq[];
  hours: string[];
  openingHours: {
    dayOfWeek: string | string[];
    opens: string;
    closes: string;
  }[];
}

const HENDERSON_HOURS = [
  "Monday–Friday, 8 AM–9 PM",
  "Sunday, 1–5 PM",
  "Saturday, closed",
];

const HENDERSON_OPENING_HOURS = [
  {
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    opens: "08:00",
    closes: "21:00",
  },
  {
    dayOfWeek: "Sunday",
    opens: "13:00",
    closes: "17:00",
  },
];

const WEEKDAY_OFFICE_HOURS = [
  "Monday–Friday, 9 AM–5 PM",
  "Saturday–Sunday, closed",
];

const WEEKDAY_OPENING_HOURS = [
  {
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
    opens: "09:00",
    closes: "17:00",
  },
];

export const LOCATIONS: LocationPageData[] = [
  {
    slug: "las-vegas-henderson-nv",
    path: "/locations/las-vegas-henderson-nv",
    title: "Henderson NV Fundraising Consultants | Catapult",
    description:
      "Fundraising consultants in Henderson, NV for capital campaigns, mid-level donor engagement, telefundraising, and legacy giving from headquarters.",
    eyebrow: "Fundraising consultants Las Vegas and Henderson",
    h1: "Fundraising and capital campaign consultants in Henderson, NV",
    heroDescription:
      "Catapult Fundraising is headquartered in Henderson, Nevada, and works with nonprofit boards across the Las Vegas Valley on capital campaigns, feasibility studies, donor engagement, telefundraising, and legacy giving.",
    intro: [
      "If you are looking for capital campaign consultants in Las Vegas or Henderson, start with the work that has to happen before a goal is announced. Catapult Fundraising is a capital campaign and donor engagement consultancy founded in 1996. The firm has 30 years of work with nonprofits, leadership has more than 40 years of fundraising experience, and clients have more than $2 billion raised over the last ten years, and $400M+ in active campaigns.",
      "Our headquarters is at 2551 N. Green Valley Parkway, Suite 202B, Henderson, NV 89014. From that office we plan and staff capital campaigns, feasibility studies, major gifts, mid-level donor programs, planned giving, telefundraising, and board development for organizations in Henderson, Las Vegas, and the rest of Southern Nevada, and for clients nationwide.",
      "Southern Nevada campaigns succeed when the case, the board, and the prospect list are tested before the public is asked to give. That is the same discipline we use everywhere. What is local is the community: the donors, civic leaders, and organizations that already know this Valley, and the published work we have already done here.",
    ],
    areaServed: ["Henderson", "Las Vegas", "Southern Nevada", "Nevada"],
    officeName: "Catapult Fundraising headquarters",
    addressLines: [
      "2551 N. Green Valley Parkway",
      "Suite 202B",
      "Henderson, NV 89014",
    ],
    streetAddress: "2551 N. Green Valley Parkway, Suite 202B",
    addressLocality: "Henderson",
    addressRegion: "NV",
    postalCode: "89014",
    proofHeading: "Published Nevada work, not invented local claims",
    proofIntro:
      "The proof on this page is limited to case studies and articles already published on this site. We do not add clients, results, or office teams that are not already public.",
    proof: [
      {
        title: "The Salvation Army of Southern Nevada finished a stalled campaign at $10 million",
        body: "The Salvation Army of Southern Nevada had a half-finished capital campaign for a new Family Services Center in North Las Vegas, no study to guide it, and construction approval on hold. Catapult ran the study that had never been done, rebuilt the gift chart as the goal moved from $6 million to $8.5 million to $10 million, and the campaign finished at $10 million, including a $1.25 million endowment.",
        href: "/insights/case-studies/salvation-army-southern-nevada-capital-campaign",
        label: "Read the Southern Nevada capital campaign case study",
      },
      {
        title: "The State of Fundraising in Nevada",
        body: "Nevada ranked 49th out of 50 states in WalletHub’s 2025 Most Charitable States study. Our briefing on that ranking explains what the data does and does not mean for capital campaign strategy in this state, including why a feasibility study matters when a board is tempted to set a goal from the project budget alone.",
        href: "/blog/the-state-of-fundraising-in-nevada",
        label: "Read The State of Fundraising in Nevada",
      },
    ],
    faqs: [
      {
        question: "Where is Catapult Fundraising located in the Las Vegas area?",
        answer:
          "Catapult Fundraising is headquartered at 2551 N. Green Valley Parkway, Suite 202B, Henderson, NV 89014. Henderson sits in the Las Vegas Valley, and the firm serves nonprofits in Henderson, Las Vegas, and Southern Nevada, as well as clients nationwide.",
      },
      {
        question: "Does Catapult work with Las Vegas and Henderson nonprofits on capital campaigns?",
        answer:
          "Yes. From the Henderson headquarters, Catapult plans and staffs capital campaigns, feasibility studies, major gifts, and public-phase calling. A published local example is the Salvation Army of Southern Nevada campaign, which finished at $10 million after Catapult restarted a stalled effort.",
      },
      {
        question: "What fundraising services are available from the Henderson office?",
        answer:
          "The same services Catapult offers nationwide: capital campaigns, feasibility studies, major gifts, mid-level donor engagement, planned giving, telefundraising, and board development. Annual fund calling is staffed from the calling center in Henderson, Nevada.",
      },
      {
        question: "Which fundraising consultants in Henderson, NV focus on donor engagement?",
        answer:
          "Catapult’s Henderson headquarters runs mid-level donor engagement and capital campaign counsel for Las Vegas Valley nonprofits. Donor engagement here means assigned conversations with mid-level donors, not a generic mailing. Start with the feasibility study when the question is a campaign goal.",
      },
      {
        question: "Who offers fundraising telemarketing and phonathon services in Henderson, NV?",
        answer:
          "Catapult staffs annual fund and public-phase calling from Henderson with trained Engagement Officers. The work is telefundraising: personalized asks and thank-you calls, not a generic telemarketing script.",
      },
      {
        question: "Where can Henderson nonprofits find legacy giving support?",
        answer:
          "Catapult’s Legacy Call program identifies and confirms bequests and other planned gifts from loyal donors. Henderson organizations can start that conversation from the headquarters office or through the planned giving service page.",
      },
      {
        question: "How do I talk with a capital campaign consultant in Henderson or Las Vegas?",
        answer:
          "Call (702) 508-0101, write to info@catapultfr.com, or book a 20-minute conversation. Office hours are Monday through Friday, 8 AM to 9 PM, and Sunday, 1 to 5 PM. The office is closed Saturday.",
      },
    ],
    hours: HENDERSON_HOURS,
    openingHours: HENDERSON_OPENING_HOURS,
  },
  {
    slug: "new-jersey",
    path: "/locations/new-jersey",
    title: "Capital Campaign Consultants New Jersey | Catapult",
    description:
      "Capital campaign consultants in New Jersey, based in Totowa and serving the Northeast Corridor. Feasibility studies, major gifts, and planned giving.",
    eyebrow: "Fundraising consultants New Jersey and the Northeast Corridor",
    h1: "Capital campaign consultants in New Jersey",
    heroDescription:
      "Catapult Fundraising’s New Jersey office is in Totowa, serving nonprofit boards in New Jersey and across the Northeast Corridor with capital campaign counsel and donor engagement.",
    intro: [
      "Nonprofit boards searching for capital campaign consultants in New Jersey need a firm that will test the goal before anyone announces it. From the Totowa office, Catapult also serves organizations across the Northeast Corridor. Catapult Fundraising was founded in 1996, has 30 years of work with nonprofits, and its leadership has more than 40 years of fundraising experience. Clients have more than $2 billion raised over the last ten years, and $400M+ in active campaigns.",
      "Our New Jersey office is at 999 Riverview Dr, Suite 252, Totowa, NJ 07512. From Totowa we serve organizations in New Jersey and the Northeast Corridor with capital campaigns, feasibility studies, major gifts, mid-level donor programs, planned giving, telefundraising, and board development. Catapult remains a national firm headquartered in Henderson, Nevada, so a New Jersey engagement uses the same campaign process as every other market.",
      "A local campaign still has to answer local questions: whether the case resonates with the donors who will carry the goal, whether the board will give and ask, and whether the prospect list can support the gift chart. Those answers come from interviews and planning, not from a slogan about the region.",
    ],
    areaServed: [
      "New Jersey",
      "New York",
      "Pennsylvania",
      "Connecticut",
      "Massachusetts",
      "Maryland",
      "Delaware",
      "Rhode Island",
      "Washington, DC",
    ],
    officeName: "Catapult Fundraising New Jersey office",
    addressLines: ["999 Riverview Dr", "Suite 252", "Totowa, NJ 07512"],
    streetAddress: "999 Riverview Dr, Suite 252",
    addressLocality: "Totowa",
    addressRegion: "NJ",
    postalCode: "07512",
    proofHeading: "Published New Jersey work",
    proofIntro:
      "Where this site already publishes a New Jersey result, we use it. We do not invent a New Jersey capital campaign case study, office roster, or local statistic.",
    proof: [
      {
        title: "A southern New Jersey hospital confirmed $1,023,000 in planned gifts",
        body: "Catapult partnered with a private hospital in southern New Jersey on a Legacy Call program for 1,000 of the hospital’s most loyal donors. Tier 1 callers reached 770 of those donors. The program confirmed 18 planned gifts totaling $1,023,000 and identified additional gift potential among donors who were not yet ready to commit. The full program took three months.",
        href: "/insights/case-studies/legacy-call-new-jersey-hospital",
        label: "Read the New Jersey hospital Legacy Call case study",
      },
      {
        title: "Campaign counsel that already serves New Jersey boards",
        body: "Catapult’s capital campaign process is the same in every market: a feasibility study, campaign planning, a quiet phase of major gifts, a staffed public phase, and stewardship. For New Jersey and Northeast Corridor organizations, that work is available from the Totowa office, with the firm’s published national results as the broader proof when a local capital campaign case study is not on the site.",
        href: "/services/capital-campaign",
        label: "See how Catapult runs a capital campaign",
      },
    ],
    faqs: [
      {
        question: "Where is Catapult Fundraising’s New Jersey office?",
        answer:
          "The New Jersey office is at 999 Riverview Dr, Suite 252, Totowa, NJ 07512. Catapult is headquartered in Henderson, Nevada, and also has an office in Corpus Christi, Texas.",
      },
      {
        question: "Does the Totowa office serve the Northeast Corridor as well as New Jersey?",
        answer:
          "Yes. The Totowa office serves nonprofit organizations in New Jersey and across the Northeast Corridor, including New York, Pennsylvania, Connecticut, Massachusetts, Maryland, Delaware, Rhode Island, and Washington, DC. Catapult also works with clients nationwide.",
      },
      {
        question: "What services do New Jersey fundraising consultants at Catapult provide?",
        answer:
          "Capital campaigns, feasibility studies, major gifts, mid-level donor engagement, planned giving, telefundraising, and board development. A published New Jersey example is the Legacy Call program that confirmed $1,023,000 in planned gifts for a southern New Jersey hospital.",
      },
      {
        question: "How do I contact Catapult about a New Jersey capital campaign?",
        answer:
          "Call (702) 508-0101, email info@catapultfr.com, or book a 20-minute conversation. Hours are Monday through Friday, 9 AM to 5 PM. Saturday and Sunday are closed.",
      },
    ],
    hours: WEEKDAY_OFFICE_HOURS,
    openingHours: WEEKDAY_OPENING_HOURS,
  },
  {
    slug: "corpus-christi-south-texas",
    path: "/locations/corpus-christi-south-texas",
    title: "Capital Campaign Consultants Corpus Christi | Catapult",
    description:
      "Capital campaign consultants in Corpus Christi and South Texas. Catapult’s Texas office supports feasibility studies, major gifts, and campaign leadership.",
    eyebrow: "Fundraising consultants Corpus Christi and South Texas",
    h1: "Capital campaign consultants in Corpus Christi and South Texas",
    heroDescription:
      "Catapult Fundraising has a Texas office in Corpus Christi, serving South Texas nonprofits with capital campaign counsel, major gift strategy, and donor engagement.",
    intro: [
      "Boards in Corpus Christi and across South Texas looking for capital campaign consultants need more than a visiting team that leaves after the kickoff. Catapult Fundraising was founded in 1996, has 30 years of work with nonprofits, and its leadership has more than 40 years of fundraising experience. Clients have more than $2 billion raised over the last ten years, and $400M+ in active campaigns.",
      "Our Texas office is in Corpus Christi. We list the city and state only. From Corpus Christi we serve South Texas organizations with capital campaigns, feasibility studies, major gifts, mid-level donor programs, planned giving, telefundraising, and board development. The firm is headquartered in Henderson, Nevada, with another office in Totowa, New Jersey, and the campaign process is the same in every market.",
      "South Texas campaigns still rise or fall on the same questions: is the goal tested, is the gift chart tied to named prospects, and is someone accountable for the next conversation? The published Corpus Christi work on this site shows what that looks like when a campaign already has a study and still needs major gift capacity and follow-through.",
    ],
    areaServed: ["Corpus Christi", "South Texas", "Texas"],
    officeName: "Catapult Fundraising Texas office",
    addressLines: ["Corpus Christi, TX"],
    addressLocality: "Corpus Christi",
    addressRegion: "TX",
    proofHeading: "Published South Texas campaign results",
    proofIntro:
      "The local proof for this office is the Ronald McDonald House Charities South Texas capital campaign already published on this site. We do not add a street address, office staff list, or results that are not already public.",
    proof: [
      {
        title: "RMHC South Texas grew a campaign from just over $5 million to more than $25 million",
        body: "Ronald McDonald House Charities South Texas provides lodging, meals, and support for families who travel to Corpus Christi while their children receive specialized medical care. The Love Builds a New Home campaign was created to replace and expand the House from 25 to 45 rooms. When Catapult joined, just over $5 million had been committed. By August 2026, more than $25 million had been raised, exceeding the $25 million public goal.",
        href: "/insights/case-studies/capital-campaign-rmhc-south-texas",
        label: "Read the RMHC South Texas capital campaign case study",
      },
      {
        title: "What that partnership actually involved",
        body: "A campaign study had already been completed by another firm, so RMHC South Texas did not need another study. It needed additional major gift capacity, accountability for campaign activity, and an organized prospect strategy. Catapult worked as an extension of the fundraising team and campaign leadership, coached staff and volunteers before solicitations, and rebuilt the strategy as the project grew.",
        href: "/insights/case-studies/capital-campaign-rmhc-south-texas",
        label: "See the full South Texas case study",
      },
    ],
    faqs: [
      {
        question: "Where is Catapult Fundraising’s Texas office?",
        answer:
          "The Texas office is in Corpus Christi, TX. We publish the city and state only, with no street address. Catapult is headquartered in Henderson, Nevada, and also has an office in Totowa, New Jersey.",
      },
      {
        question: "Does Catapult work with Corpus Christi and South Texas nonprofits on capital campaigns?",
        answer:
          "Yes. A published local example is Ronald McDonald House Charities South Texas, whose Love Builds a New Home campaign grew from just over $5 million in commitments to more than $25 million raised by August 2026.",
      },
      {
        question: "What fundraising services are available from the Corpus Christi office?",
        answer:
          "Capital campaigns, feasibility studies, major gifts, mid-level donor engagement, planned giving, telefundraising, and board development, using the same process Catapult uses for clients nationwide.",
      },
      {
        question: "How do I reach a capital campaign consultant in Corpus Christi?",
        answer:
          "Call (702) 508-0101, email info@catapultfr.com, or book a 20-minute conversation. Hours are Monday through Friday, 9 AM to 5 PM. Saturday and Sunday are closed.",
      },
    ],
    hours: WEEKDAY_OFFICE_HOURS,
    openingHours: WEEKDAY_OPENING_HOURS,
  },
];

export const LOCATION_LINKS = LOCATIONS.map((location) => ({
  href: location.path,
  label:
    location.slug === "las-vegas-henderson-nv"
      ? "Las Vegas and Henderson, NV"
      : location.slug === "new-jersey"
        ? "New Jersey"
        : "Corpus Christi and South Texas",
}));

export function getLocationBySlug(slug: string): LocationPageData | undefined {
  return LOCATIONS.find((location) => location.slug === slug);
}
