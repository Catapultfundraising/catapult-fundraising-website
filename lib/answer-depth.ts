import type { Answer, AnswerSection, RelatedLink } from "@/lib/answers";

type Depth = {
  lead: string;
  sections: AnswerSection[];
  faqs: { question: string; answer: string }[];
  related?: RelatedLink[];
  lastModified?: string;
};

const TOOLS = {
  gift: { label: "Gift chart calculator", href: "/resources/gift-chart-calculator" },
  ready: { label: "Campaign Readiness Assessment", href: "/resources/campaign-readiness-assessment" },
};

export const ANSWER_DEPTH: Record<string, Depth> = {
  "why-do-donors-stop-giving": {
    lead: "Donors usually stop giving because the relationship went quiet: a late or generic thank-you, no personal follow-up, or no reminder of impact between appeals. The lapse is often a stewardship failure, not a sudden loss of belief in the mission.",
    sections: [
      {
        heading: "What a lapse usually is, and is not",
        body: [
          "Most donors who disappear were not offended by the mission. They were never thanked in a way that felt personal, never asked again with their own giving history in mind, or never shown what the last gift did. Silence after a gift is a decision the organization made, even when nobody intended it.",
          "That is why Catapult treats thank-you speed and personalization as program design. AF Connect sends thank-you letters within 24-48 hours of contact. Mid-level and annual fund conversations use the donor's history rather than a single generic ask.",
        ],
      },
      {
        heading: "What to do after you see the pattern",
        bullets: [
          "Thank every gift quickly, and make the thank-you specific to the donor.",
          "Segment lapsed donors instead of mailing them the same appeal that already failed.",
          "Call to thank before you call to ask again.",
          "Keep mid-level donors assigned to a person, not only to a mailing list.",
        ],
        serviceLink: { lead: "For a staffed annual fund calling program, review", label: "telefundraising and AF Connect", href: "/services/telefundraising" },
      },
    ],
    faqs: [
      { question: "Do donors stop giving because they no longer care?", answer: "Sometimes a donor's circumstances change. More often the organization lost touch: the thank-you was late, the next ask was generic, or nobody reported impact. Treat a lapse as a relationship problem first." },
      { question: "Should lapsed donors get the same appeal as current donors?", answer: "No. Lapsed donor reactivation works better as its own segment, with a thank-you for past support and a personal invitation to return." },
    ],
    related: [
      { label: "How do you reactivate lapsed donors?", href: "/answers/how-do-you-reactivate-lapsed-donors" },
      { label: "Seven touchpoints for donor loyalty", href: "/blog/seven-touchpoints-donor-loyalty-between-asks" },
      { label: "Annual fund calling", href: "/services/telefundraising" },
    ],
  },
  "how-do-you-cultivate-major-donors": {
    lead: "Cultivate major donors by building a real relationship before any gift amount is discussed. A personal introduction, a conversation about the work they care about, and a qualification call come first. The ask comes after that sequence, with a researched range.",
    sections: [
      {
        heading: "A donor cultivation plan that can be followed",
        body: [
          "A donor cultivation plan is a written sequence, not a hope that someone will remember to call. Name the prospect, the relationship owner, the next conversation, and the date. Cultivation without a next step is a social visit.",
          "Catapult's Donor Engagement methodology treats the order as non-negotiable: a leadership introduction, an area-of-impact conversation, a qualification call, and only then a letter that previews the ask. Legacy Call uses the same discipline: a stewardship conversation comes before any gift-planning discussion.",
        ],
      },
      {
        heading: "What cultivation is not",
        bullets: [
          "It is not a gala invitation with no follow-up.",
          "It is not a wealth screen with no conversation.",
          "It is not an ask disguised as a tour.",
          "It is not a major gift officer evaluation that ignores whether anyone cultivated the donor first.",
        ],
        serviceLink: { lead: "For the tier between annual fund and major gifts, review", label: "mid-level donor engagement", href: "/services/mid-level-donor-program" },
      },
    ],
    faqs: [
      { question: "How long should cultivation last before a major gift ask?", answer: "Long enough for the donor to know the work, the leadership, and the purpose of the gift. The calendar depends on the relationship. The rule is sequence, not a fixed number of weeks." },
      { question: "Who should own cultivation?", answer: "One named person. Shared ownership usually means nobody calls. Volunteer solicitors can join the ask after staff or counsel has prepared the relationship." },
    ],
    related: [
      { label: "How do you ask for a major gift?", href: "/answers/how-do-you-ask-for-a-major-gift" },
      { label: "Don't ask at the party", href: "/blog/dont-ask-at-the-party-cultivation-events-major-donors" },
      { label: "Mid-level donor engagement", href: "/services/mid-level-donor-program" },
    ],
  },
  "how-do-you-recruit-a-capital-campaign-committee": {
    lead: "Recruit a capital campaign committee from people the community already respects, who will make their own leadership gift, and who will personally ask others. Names surface during the feasibility study. Formal recruitment and training happen in campaign planning, after the study.",
    sections: [
      {
        heading: "When recruitment actually starts",
        body: [
          "The feasibility study comes first. Interviews with board members and top prospects show who has credibility, who will give, and who will ask. That is intelligence for recruitment, not a substitute for the study.",
          "After the study is delivered, a readiness phase happens only if the study recommends it. Committee recruitment and training then belong in campaign planning, typically 3 to 6 months, before quiet-phase asks begin.",
        ],
      },
      {
        heading: "The three tests of a committee member",
        bullets: [
          "Credibility with the prospects they will visit.",
          "Willingness to make their own gift first.",
          "Willingness to ask, not only to lend a name.",
        ],
        serviceLink: { lead: "For how Catapult staffs campaign counsel, review", label: "capital campaign consulting", href: "/services/capital-campaign" },
      },
    ],
    faqs: [
      { question: "Should the committee be recruited before the feasibility study?", answer: "Listen for natural candidates during the study. Do not lock a public campaign committee, or start solicitations, before the study is delivered and the goal is tested." },
      { question: "What if a respected person will not ask?", answer: "They can still be a friend of the campaign. They should not hold a solicitor seat. A committee recruited for prestige rather than asking is a common reason gift charts stall." },
    ],
    related: [
      TOOLS.ready,
      { label: "Capital campaign timeline", href: "/guides/capital-campaign-timeline" },
      { label: "How to plan and conduct a capital campaign", href: "/answers/how-do-you-plan-and-conduct-a-capital-campaign" },
    ],
  },
  "how-do-you-build-an-annual-fund": {
    lead: "Build an annual fund by cleaning and segmenting the donor file first, then making personal asks based on giving history, and thanking quickly. The annual fund is yearly operating support. It is not a capital campaign, and it should keep running while a campaign is underway.",
    sections: [
      {
        heading: "The work before the first call",
        body: [
          "A strong annual fund starts with database work: cleanup, research, and segmentation by giving history and interest. AF Connect then trains Engagement Officers on the organization's case and sets individualized ask amounts from five-year giving history.",
          "Fulfillment closes the loop. Thank-you letters go out within 24-48 hours, and pledged dollars have to be collected. A pledge that is never fulfilled does not help the annual fund.",
        ],
      },
      {
        heading: "Keep the annual fund alive during a campaign",
        body: [
          "Many organizations run an annual fund and a capital campaign at the same time. A poorly sequenced campaign can cannibalize annual gifts if the same donors are asked twice without a clear reason. Coordinate the two so the broader base stays engaged while quiet-phase major gift conversations happen.",
        ],
        serviceLink: { lead: "For staffed annual fund calling, review", label: "telefundraising and AF Connect", href: "/services/telefundraising" },
      },
    ],
    faqs: [
      { question: "What is an annual fund?", answer: "An annual fund is the yearly appeal for unrestricted operating support. It repeats. A capital campaign has a defined goal, a start, and an end." },
      { question: "Where should a new annual fund start?", answer: "Start with the file you already have: lapsed, current, and upgrading donors. Acquisition can wait until current donors are being thanked and asked properly." },
    ],
    related: [
      { label: "Capital campaign vs. annual fund", href: "/answers/capital-campaign-vs-annual-fund" },
      { label: "How to use the phone today", href: "/blog/how-to-effectively-use-the-phone-today" },
      { label: "The annual fund and donor relationships", href: "/blog/annual-fund-donor-relationships-lasting-philanthropy" },
    ],
  },
  "how-long-does-a-capital-campaign-take": {
    lead: "A full capital campaign typically spans several years. The feasibility study comes first. Readiness follows only if the study recommends it. Planning often takes 3 to 6 months, and the quiet phase typically runs 24 to 36 months before the public phase and stewardship.",
    sections: [
      {
        heading: "What drives the capital campaign timeline",
        body: [
          "The quiet phase is the biggest driver, because leadership gifts cannot be compressed without damaging the relationships the campaign depends on. Calendar access to the top of the gift chart is usually the constraint, not the number of names on a list.",
          "A month-by-month planning view is in the capital campaign timeline guide. Use it as a sequence, not as a promise that every lead gift will close on a first visit.",
        ],
      },
      {
        heading: "Where timelines slip",
        bullets: [
          "A goal is announced before the feasibility study.",
          "Readiness work is treated as automatic, or skipped when the study recommended it.",
          "Planning is compressed, so volunteers ask without a gift chart or training.",
          "The public phase starts before 70 to 80 percent or more is committed.",
        ],
        serviceLink: { lead: "For the study that starts the calendar, review", label: "the feasibility study", href: "/services/feasibility-study" },
      },
    ],
    faqs: [
      { question: "Can a capital campaign be finished in 18 months?", answer: "Some smaller efforts move faster. A full campaign with a 24 to 36 month quiet phase typically spans several years. A tidy 18-month promise is usually a wish." },
      { question: "When does the timeline start?", answer: "It starts with the feasibility study, not with a public kickoff. Interviews generally take about three months, and the report follows within four weeks." },
    ],
    related: [
      { label: "Capital campaign timeline guide", href: "/guides/capital-campaign-timeline" },
      TOOLS.gift,
      TOOLS.ready,
    ],
  },
  "what-is-a-capital-campaign": {
    lead: "A capital campaign is a structured, time-bound fundraising effort to raise a specific dollar goal, usually for a building, endowment, or major program. It is not the annual fund. The feasibility study comes first, before a goal is announced to the public.",
    sections: [
      {
        heading: "Capital campaign definition, in plain language",
        body: [
          "People search for a capital campaign definition, capital fundraising, and even the misspelling capitol campaigns. They mean the same thing: a campaign with a start, a goal, and an end, aimed at a capital or endowment purpose rather than this year's operating budget.",
          "Catapult runs a campaign through a feasibility study first. After the study is delivered, a readiness phase happens only if the study recommends it. Planning, the quiet phase, the public phase, and stewardship follow.",
        ],
      },
      {
        heading: "How a campaign differs from annual fundraising",
        bullets: [
          "Purpose: a building, endowment, or major program, not this year's operations.",
          "Ask: often a multi-year pledge, not a single annual gift.",
          "Math: a gift chart, with leadership gifts at the top.",
          "Timing: several years, with the quiet phase carrying most of the dollars.",
        ],
        serviceLink: { lead: "For counsel from the study through the public phase, review", label: "capital campaign consulting", href: "/services/capital-campaign" },
      },
    ],
    faqs: [
      { question: "What is a capital campaign in fundraising?", answer: "It is a time-bound effort to raise a set dollar goal for a capital project, endowment, or major program. It is planned, tested, and then solicited in phases." },
      { question: "Is a capital campaign the same as capital fundraising?", answer: "Yes. Capital fundraising and fundraising capital campaigns refer to the same kind of effort: raising a defined goal for a capital or endowment purpose." },
    ],
    related: [
      { label: "Capital campaign vs. annual fund", href: "/answers/capital-campaign-vs-annual-fund" },
      { label: "What is a feasibility study?", href: "/answers/what-is-a-capital-campaign-feasibility-study" },
      TOOLS.gift,
      TOOLS.ready,
    ],
  },
  "major-gift-officer-vs-donor-engagement-program": {
    lead: "A major gift officer manages a small portfolio of already identified prospects. A donor engagement program works one tier below that, cultivating mid-level donors a single officer's calendar cannot cover. In practice the two programs should feed each other, not compete.",
    sections: [
      {
        heading: "Major gift officer evaluation, without the false choice",
        body: [
          "Evaluate a major gift officer on qualified visits, proposals, and movement through the pipeline, not only on closed dollars in the first year. A portfolio of 100 to 150 genuine prospects is already a full load. Asking one officer to also discover every mid-level donor is how programs stall.",
          "Catapult's Donor Engagement program identifies and cultivates mid-level donors, then hands warmer prospects to the major gift team. Clients typically see 20-30% average gift growth at renewal in that program.",
        ],
      },
      {
        heading: "When you need both",
        bullets: [
          "You have mid-level donors with no relationship owner.",
          "The major gift portfolio is shrinking because nobody is qualifying new names.",
          "Leadership wants a hire before the list is screened.",
        ],
        serviceLink: { lead: "For the mid-level program that feeds major gifts, review", label: "mid-level donor engagement", href: "/services/mid-level-donor-program" },
      },
    ],
    faqs: [
      { question: "Should we hire a major gift officer or start a donor engagement program?", answer: "If mid-level donors have no owner, start there or run both. A major gift officer without a pipeline spends the year rediscovering names the file already holds." },
      { question: "How do you evaluate a major gift officer?", answer: "Look at portfolio quality, qualification, visits, proposals, and stewardship. Dollars lag the work. Judging only on first-year revenue pushes officers toward easy small gifts." },
    ],
    related: [
      { label: "What is a mid-level donor program?", href: "/answers/what-is-a-mid-level-donor-program" },
      { label: "How to build a major gifts program", href: "/answers/how-do-you-build-a-major-gifts-program" },
      { label: "Donor loyalty assessment", href: "/resources/donor-loyalty-assessment" },
    ],
  },
  "how-do-nonprofits-increase-individual-giving": {
    lead: "Increase individual giving by segmenting the donor file, personalizing the ask, and thanking quickly. Upgrading current donors is usually faster than buying new names. Phone conversations with a researched ask outperform a single generic appeal to the whole list. Start with the donors you already have.",
    sections: [
      {
        heading: "Start with the donors you already have",
        body: [
          "AF Connect individualizes ask amounts from five-year giving history and uses 3 to 15+ differentiated attempts rather than one blanket appeal. Donor Engagement has produced 20-30% average gift growth at renewal.",
          "Stewardship speed matters as much as the ask. Thank-you letters within 24-48 hours improve the odds of the next gift.",
        ],
      },
      {
        heading: "What not to do first",
        bullets: [
          "Do not buy a new acquisition channel before current donors are thanked.",
          "Do not use one ask amount for the whole file.",
          "Do not leave mid-level donors on the annual fund mail stream with no conversation.",
        ],
        serviceLink: { lead: "For segmented annual fund calling, review", label: "telefundraising", href: "/services/telefundraising" },
      },
    ],
    faqs: [
      { question: "Is acquiring new donors the fastest way to grow individual giving?", answer: "Usually not. The existing file already holds lapsed, mid-level, and loyal donors whose next gift is more reachable than a stranger's first gift." },
      { question: "Does a larger ask alone raise the average gift?", answer: "Only if the donor has been thanked, engaged, and shown impact. An unexplained higher number in the mail is easy to ignore." },
    ],
    related: [
      { label: "How to increase average gift size", href: "/answers/how-can-nonprofits-increase-average-gift-size" },
      { label: "Mid-level donor engagement", href: "/services/mid-level-donor-program" },
    ],
  },
  "how-do-you-ask-for-a-major-gift": {
    lead: "Ask for a major gift only after cultivation has established the relationship, the case, and a researched ask range. Thank the donor for past support, name a specific purpose, and ask for a specific amount. The ask is the end of a sequence, not the first conversation.",
    sections: [
      {
        heading: "How to ask for a major gift, step by step",
        body: [
          "Prepare the pairing, the dollar range, and the purpose before the visit. Use the gift chart and the donor's history. Rehearse. Then make the ask in person whenever the gift warrants it, and be quiet after the number is on the table.",
          "Catapult builds ask amounts from prospect research and giving history rather than a flat round number. Every calling program's first touch includes a genuine thank-you before the request.",
        ],
      },
      {
        heading: "Major gift solicitation mistakes",
        bullets: [
          "Asking before anyone has cultivated the donor.",
          "Asking without a number.",
          "Sending the wrong person.",
          "Leaving with no next step if the donor needs time.",
        ],
        serviceLink: { lead: "For campaign counsel that coaches solicitations, review", label: "capital campaign consulting", href: "/services/capital-campaign" },
      },
    ],
    faqs: [
      { question: "Who should make a major gift ask?", answer: "The person the donor will take seriously, often a volunteer peer with staff or counsel support. The solicitor should already have made their own gift." },
      { question: "What if the donor says they need to think?", answer: "Agree on a follow-up date before you leave. An open-ended maybe is how quiet-phase calendars slip." },
    ],
    related: [
      { label: "The Ask Ladder", href: "/blog/the-ask-ladder-structuring-a-major-gift-solicitation" },
      { label: "Key steps for soliciting major donors", href: "/blog/key-steps-for-soliciting-major-donors" },
      TOOLS.gift,
    ],
  },
  "what-fundraising-strategies-work-best-for-nonprofits": {
    lead: "The fundraising strategies that work best treat every donor conversation with the same care as a major gift visit: personal, specific, and followed by a real thank-you. Segmented calling, mid-level engagement, and legacy conversations outperform generic mass outreach for most nonprofits.",
    sections: [
      {
        heading: "Strategies with documented results on this site",
        body: [
          "An AF Connect program for Special Olympics of Indiana achieved an 85% pledge rate with lapsed donors, nearly double the 45% industry average, and lifted average gift size by 39%. A Legacy Call program identified $6.8 million in planned gifts for an international ministry across two calling phases.",
          "Pairing a phone conversation with personalized digital follow-up consistently outperforms either channel alone.",
        ],
      },
      {
        heading: "Put campaign strategy in the right order",
        body: [
          "If the question is a capital campaign, the feasibility study comes first. Do not start with a public launch strategy. Build the annual fund, mid-level, and legacy base so a later campaign is not trying to create a donor community under a deadline.",
        ],
        serviceLink: { lead: "For campaign counsel, review", label: "capital campaign consulting", href: "/services/capital-campaign" },
      },
    ],
    faqs: [
      { question: "What fundraising strategy should a small nonprofit start with?", answer: "Start with the current donor file: thank, segment, and ask personally. Then add mid-level and legacy conversations. A campaign comes after a feasibility study, not before the base is engaged." },
      { question: "Does digital fundraising replace calling?", answer: "No. Digital touches reinforce a conversation. They do not replace a personal ask." },
    ],
    related: [
      { label: "Special Olympics Indiana case study", href: "/insights/case-studies/af-connect-special-olympics-indiana" },
      { label: "Multi-channel fundraising", href: "/blog/multi-channel-fundraising-are-you-missing-the-mark" },
    ],
  },
  "how-do-you-increase-donor-retention": {
    lead: "Increase donor retention by thanking quickly, staying in touch between asks, and making the next ask personal. Retention is driven more by stewardship than by the wording of the appeal. Donors who feel known are more likely to give again.",
    sections: [
      {
        heading: "The retention habits that matter",
        body: [
          "AF Connect sends thank-you letters within 24-48 hours and uses up to 15 differentiated outreach attempts so no donor is contacted the same way twice in a row. Donor Engagement builds thank-you calls, special-occasion calls, and handwritten notes into the journey.",
          "Catapult has documented up to a 100% increase in meaningful donor engagement compared with mail-only outreach.",
        ],
      },
      {
        heading: "Retention during a campaign",
        body: [
          "Keep annual fund and mid-level donors engaged while quiet-phase major gifts are underway. A campaign that goes silent with the broader base spends the next year repairing retention it already had.",
        ],
        serviceLink: { lead: "For mid-level stewardship, review", label: "mid-level donor engagement", href: "/services/mid-level-donor-program" },
      },
    ],
    faqs: [
      { question: "What is the fastest retention improvement?", answer: "Thank the last gift quickly and specifically. Then make sure someone owns the relationship before the next appeal." },
      { question: "Do more appeals improve retention?", answer: "Not by themselves. More generic asks can wear donors out. Better segmentation and faster thanks do more than extra mail." },
    ],
    related: [
      { label: "Seven touchpoints between asks", href: "/blog/seven-touchpoints-donor-loyalty-between-asks" },
      { label: "Year-end donor retention plan", href: "/blog/year-end-donor-retention-90-day-plan" },
    ],
  },
  "how-can-nonprofits-increase-average-gift-size": {
    lead: "Increase average gift size by asking each donor for an amount tied to their own giving history and capacity, after they have been thanked and engaged. A single suggested amount across the whole file leaves real upgrades on the table.",
    sections: [
      {
        heading: "Personalize the ask",
        body: [
          "AF Connect builds individualized ask amounts from five-year giving history. That program lifted average gift size by 39% for Special Olympics of Indiana. Donor Engagement programs have produced 20-30% average gift growth at renewal.",
          "Cultivation is what makes a larger ask land. A donor who has been thanked and shown impact can hear an upgrade. A donor who only sees a higher number in the mail often cannot.",
        ],
      },
      {
        heading: "Where upgrades usually sit",
        bullets: [
          "Loyal annual donors who have never been asked for more.",
          "Mid-level donors with no relationship owner.",
          "Lapsed donors whose last gift was meaningful.",
        ],
        serviceLink: { lead: "For upgrade conversations at mid-level, review", label: "mid-level donor engagement", href: "/services/mid-level-donor-program" },
      },
    ],
    faqs: [
      { question: "Should every donor be asked to double their gift?", answer: "No. The right upgrade is personal. Some donors are already at capacity. Others have never been asked for a gift that matches their history." },
      { question: "Does a gift chart apply to the annual fund?", answer: "A campaign gift chart is a capital campaign tool. Annual fund upgrades still need personalized amounts, just not a campaign pyramid." },
    ],
    related: [
      { label: "Special Olympics Indiana case study", href: "/insights/case-studies/af-connect-special-olympics-indiana" },
      TOOLS.gift,
    ],
  },
  "how-do-you-increase-annual-giving": {
    lead: "Increase annual giving through segmentation, personalized ask amounts, and faster stewardship, not simply more solicitations. Train callers on the case, thank donors within 24 to 48 hours, and follow every pledge until it is fulfilled. Extra mail alone rarely fixes a weak annual fund.",
    sections: [
      {
        heading: "What AF Connect changes",
        body: [
          "The program segments donors by giving history and interest, sets asks from five-year history, and uses 3 to 15+ differentiated attempts. Digital stewardship is included. For Special Olympics of Indiana, lapsed-donor pledge rate reached 85%, and average gift size rose 39%.",
        ],
      },
      {
        heading: "Annual giving and the rest of the program",
        body: [
          "Annual giving is where future mid-level, major, and legacy donors are kept. If the annual fund is treated as leftover work, the campaign pipeline thins out. Keep annual donors thanked and asked personally even while a capital campaign is in the quiet phase.",
        ],
        serviceLink: { lead: "For the annual fund calling program, review", label: "telefundraising and AF Connect", href: "/services/telefundraising" },
      },
    ],
    faqs: [
      { question: "What is annual giving?", answer: "Annual giving is the yearly unrestricted support that funds operations. It is the annual fund, distinct from a capital campaign." },
      { question: "Will more mail increase annual giving?", answer: "Not reliably. Segmentation, a personal ask, and a fast thank-you do more than another generic appeal." },
    ],
    related: [
      { label: "How to build an annual fund", href: "/answers/how-do-you-build-an-annual-fund" },
      { label: "How to use the phone today", href: "/blog/how-to-effectively-use-the-phone-today" },
    ],
  },
  "how-can-my-nonprofit-raise-more-money": {
    lead: "Raise more money first from the donor file you already have: reactivate lapsed donors, upgrade mid-level donors, and start legacy conversations with loyal donors. A capital campaign comes after that base is engaged, and only after a feasibility study tests the goal.",
    sections: [
      {
        heading: "The order of operations",
        body: [
          "A faith-based organization's segmented Reactivate, Renewal, and Upgrade campaign drove a 32% higher response rate among lapsed donors and qualified 9% of participants for a major gift appointment, without acquiring a single new donor.",
          "Only after existing-donor capacity is captured does a campaign or acquisition strategy usually make sense. A campaign performs best on an already engaged base.",
        ],
      },
      {
        heading: "If the board wants a campaign",
        body: [
          "Start with a feasibility study. Do not announce a goal from the project budget. The free Campaign Readiness Assessment is a self-check, not a substitute for the study.",
        ],
        serviceLink: { lead: "When a campaign is the question, start with", label: "the feasibility study", href: "/services/feasibility-study" },
      },
    ],
    faqs: [
      { question: "What is the lowest-risk way to raise more this year?", answer: "Work the current file: thank, reactivate, and upgrade. New acquisition and a campaign are later decisions." },
      { question: "Should we launch a capital campaign to raise more money?", answer: "Only after a feasibility study tests the goal. A campaign is the wrong first tool if current donors are not being engaged." },
    ],
    related: [
      TOOLS.ready,
      { label: "Mid-level donor case study", href: "/insights/case-studies/mid-level-donor-engagement-faith-based-organization" },
      { label: "How to create a fundraising strategy", href: "/answers/how-do-you-create-a-successful-fundraising-strategy" },
    ],
  },
  "how-do-you-find-major-donors": {
    lead: "Find major donors first inside the current donor file: loyal, long-tenured donors whose capacity has never been assessed. Wealth screening helps, but a conversation confirms interest. Looking only outside the file misses people who already give to you. Start with loyalty, then confirm capacity.",
    sections: [
      {
        heading: "Loyalty is a prospecting signal",
        body: [
          "Catapult starts with wealth screening and giving-pattern analysis, looking for long tenure at modest levels. Consistent loyalty is often a stronger predictor of major gift readiness than a single large past gift.",
          "In one documented case, engagement among donors with lifetime giving under $350 generated 467 new gifts and a 72% increase in overall giving from that segment.",
        ],
      },
      {
        heading: "From a name to a prospect",
        bullets: [
          "Screen and rank the file.",
          "Review the list so major gift portfolios are not double-called.",
          "Qualify with a real conversation.",
          "Assign a next step and a date.",
        ],
        serviceLink: { lead: "For finding hidden potential in the file, review", label: "mid-level donor engagement", href: "/services/mid-level-donor-program" },
      },
    ],
    faqs: [
      { question: "Do we need to find major donors outside our database?", answer: "Sometimes. Most organizations still have unidentified prospects already giving. Start there." },
      { question: "Is a wealth score enough?", answer: "No. Capacity without affinity is a research note, not a prospect. Qualification confirms both." },
    ],
    related: [
      { label: "Hidden donor potential case study", href: "/insights/case-studies/engaging-hidden-donor-potential-performing-arts-organization" },
      { label: "How to identify planned giving prospects", href: "/answers/how-do-you-identify-planned-giving-prospects" },
    ],
  },
  "how-do-you-increase-planned-gifts": {
    lead: "Increase planned gifts by moving from passive marketing to live conversations with loyal, long-tenured donors. A brochure does not confirm intent. A qualification call does, followed by gift-planning help when the donor is ready to talk about a gift. Start with the loyal file.",
    sections: [
      {
        heading: "What Legacy Call measures",
        body: [
          "Tier 1 qualifying calls reach 60-70% of prospects with a 10-15% positive response rate. Tier 2 gift-planning conversations close 25-32% of those qualified leads, at an average confirmed gift commitment of roughly $48,500.",
          "A two-phase program identified $6.8 million in planned gifts across 3,100 loyal donors for an international ministry. A New Jersey hospital program secured $1,023,000.",
        ],
      },
      {
        heading: "What to stop relying on",
        bullets: [
          "A newsletter mention with no follow-up.",
          "A will tool with nobody assigned to answer questions.",
          "Waiting for donors to self-identify.",
        ],
        serviceLink: { lead: "For planned giving outreach, review", label: "Legacy Call and planned giving", href: "/services/planned-giving" },
      },
    ],
    faqs: [
      { question: "Do planned gifts increase if we only add a web page?", answer: "A page helps donors who are already looking. Most confirmed intentions come from a conversation with a loyal donor." },
      { question: "Who should we call first?", answer: "Long-tenured, consistent donors, even when their annual gifts are modest." },
    ],
    related: [
      { label: "International ministry Legacy Call", href: "/insights/case-studies/legacy-call-international-ministry" },
      { label: "How to start a planned giving program", href: "/blog/how-to-start-a-planned-giving-program" },
    ],
  },
  "how-do-you-start-a-planned-giving-program": {
    lead: "Start a planned giving program with live conversations, not a new brochure. Begin with loyal donors who have given for years, often at modest levels. Identify the list, review it with staff, then qualify interest before any gift-planning discussion begins.",
    sections: [
      {
        heading: "A practical start, without waiting for a specialist hire",
        body: [
          "Legacy Call follows seven steps: identify prospects, review the list with the client, send a pre-call letter, qualify by phone, refer eligible prospects to a Gift Planning Specialist, confirm and report, and hand the relationship back to the organization.",
          "On this site, 41% of planned giving donors have given 10+ consecutive years. They are already more receptive than most organizations assume.",
        ],
      },
      {
        heading: "How to start a planned giving program this quarter",
        bullets: [
          "Pull loyal donors from the file.",
          "Approve the list before anyone is called.",
          "Thank first, then ask whether they have considered a legacy gift.",
          "Document intentions separately from realized gifts.",
        ],
        serviceLink: { lead: "For a staffed start, review", label: "planned giving and Legacy Call", href: "/services/planned-giving" },
      },
    ],
    faqs: [
      { question: "Do we need a planned giving director to start?", answer: "No. You need a clean loyal-donor list and qualifying conversations. Specialist help comes after interest is confirmed." },
      { question: "Should we market planned gifts to the whole file?", answer: "Start with loyalty, not with a blast to every name. The best prospects are often not the largest annual donors." },
    ],
    related: [
      { label: "How to start a planned giving program", href: "/blog/how-to-start-a-planned-giving-program" },
      { label: "Donor loyalty assessment", href: "/resources/donor-loyalty-assessment" },
    ],
  },
  "biggest-capital-campaign-mistakes": {
    lead: "The biggest capital campaign mistakes are skipping the feasibility study, announcing an untested goal, going public too early, treating the public phase as leftover work, and recruiting a committee that will not give or ask. Each one is avoidable if the study comes first.",
    sections: [
      {
        heading: "The mistakes in the order they usually happen",
        bullets: [
          "Setting the goal from the project budget, with no feasibility study.",
          "Starting readiness work before the study, or skipping it when the study recommended it.",
          "Going public before 70 to 80 percent or more is committed.",
          "Handing the public phase to a generic calling vendor with no campaign discipline.",
          "Recruiting committee members for prestige rather than giving and asking.",
        ],
      },
      {
        heading: "What to do instead",
        body: [
          "Commission the study. Wait for the report. Revise the goal or the case if the findings require it. Then plan, solicit quietly, and go public only when the threshold and the operations are ready.",
        ],
        serviceLink: { lead: "For counsel that starts with the study, review", label: "capital campaign consulting", href: "/services/capital-campaign" },
      },
    ],
    faqs: [
      { question: "What is the most common capital campaign mistake?", answer: "Skipping or rushing the feasibility study and announcing a goal that has not been tested against real prospect capacity." },
      { question: "Is going public early a way to create momentum?", answer: "No. A public launch is social proof. Asking the community to fund an uncertain goal from near zero invites the question of why insiders have not given." },
    ],
    related: [
      TOOLS.ready,
      { label: "Capital campaign timeline", href: "/guides/capital-campaign-timeline" },
      { label: "Is my nonprofit ready?", href: "/answers/is-my-nonprofit-ready-for-a-capital-campaign" },
    ],
  },
  "how-do-you-identify-planned-giving-prospects": {
    lead: "Identify planned giving prospects by loyalty first: donors who have given consistently, often at modest levels, for a decade or more. Confirm interest with a live conversation. Gift size alone is a weaker signal than years of faithful support to the mission.",
    sections: [
      {
        heading: "How to find planned giving prospects in the file",
        body: [
          "Legacy Call starts with donor-data analysis of the existing file, then confirms interest through Tier 1 qualifying calls. Data without a conversation is still a mailing list.",
          "The Hill School's published comment remains the clearest scale comparison on this site: visiting 1,000 donors could take about 8 years for one director; Legacy Calls reached them in 3 months.",
        ],
      },
      {
        heading: "Signals worth ranking",
        bullets: [
          "Consecutive years of giving.",
          "Consistent modest gifts, not only large ones.",
          "Event attendance, volunteering, or other affinity.",
          "A live statement of interest, documented separately from a realized gift.",
        ],
        serviceLink: { lead: "For identifying and confirming legacy prospects, review", label: "planned giving and Legacy Call", href: "/services/planned-giving" },
      },
    ],
    faqs: [
      { question: "Are the largest annual donors the best planned giving prospects?", answer: "Not usually. The most loyal donors are often the strongest legacy prospects, even when their annual gifts are modest." },
      { question: "Can we identify planned giving prospects from wealth screening alone?", answer: "Screening can help rank a list. A conversation is what identifies a real prospect." },
    ],
    related: [
      { label: "The Hill School case study", href: "/insights/case-studies/legacy-calls-hill-school" },
      { label: "Jeff Grandy on loyalty and legacy", href: "/blog/planned-giving-loyalty-jeff-grandy-first-day-podcast" },
      { label: "Donor loyalty assessment", href: "/resources/donor-loyalty-assessment" },
    ],
  },
  "how-do-you-create-a-successful-fundraising-strategy": {
    lead: "Create a fundraising strategy by assessing the current file and program mix first, then closing the largest gap. Annual fund, mid-level, legacy, and campaign work should reinforce each other. A capital campaign still starts with a feasibility study, not a launch.",
    sections: [
      {
        heading: "Gap analysis before goals",
        body: [
          "Look program by program: annual fund, mid-level, planned giving, and major gifts. Find where the organization already has traction and where the untapped gap sits. A wishlist of goals is not a strategy.",
          "Catapult builds strategy across capital campaign counsel, mid-level donor engagement, Legacy Call, and AF Connect. The strongest plans run more than one of these in parallel.",
        ],
      },
      {
        heading: "Where a campaign fits",
        body: [
          "If the strategy includes a capital campaign, the feasibility study comes first. Readiness work happens only if the study recommends it. Do not write a campaign strategy that starts with a public launch.",
        ],
        serviceLink: { lead: "For campaign counsel inside a wider strategy, review", label: "capital campaign consulting", href: "/services/capital-campaign" },
      },
    ],
    faqs: [
      { question: "What should a fundraising strategy include?", answer: "An honest read of the file, the programs that will close the gap, owners, and a calendar. If a campaign is included, the study comes first." },
      { question: "Should strategy be sequential?", answer: "Not always. A healthy annual fund, mid-level program, and legacy pipeline strengthen a future campaign. They do not have to wait in a single line." },
    ],
    related: [
      { label: "About Catapult", href: "/about" },
      TOOLS.ready,
      { label: "How can my nonprofit raise more money?", href: "/answers/how-can-my-nonprofit-raise-more-money" },
    ],
  },
  "is-my-nonprofit-ready-for-a-capital-campaign": {
    lead: "You know a nonprofit is ready for a capital campaign only after a feasibility study tests the goal, the case, leadership, and prospects. The free Campaign Readiness Assessment is a self-check. It is not the readiness phase and does not replace the study.",
    sections: [
      {
        heading: "Readiness is a finding, not a slogan",
        body: [
          "The study comes first. After it is delivered, the findings decide whether a campaign readiness phase is needed to close gaps in the case, leadership, prospects, or board. If the study does not recommend that work, the campaign moves on without it.",
          "Practical signals still matter: a board willing to give and ask, a specific project, prospects who can consider leadership gifts, and the capacity to steward pledges for years.",
        ],
      },
      {
        heading: "If the pieces are not in place",
        body: [
          "That is information, not a reason to invent a public launch. The timeline may need mid-level engagement or major gift cultivation first. Use the gift chart calculator to see the math, then let the study test whether named prospects can fill it.",
        ],
        serviceLink: { lead: "For the study that answers readiness with donor evidence, review", label: "the feasibility study", href: "/services/feasibility-study" },
      },
    ],
    faqs: [
      { question: "Can a self-check tell us we are ready to launch?", answer: "No. The Campaign Readiness Assessment grades what your team already knows. A feasibility study tests the goal with confidential interviews." },
      { question: "Does every campaign need a readiness phase?", answer: "No. Readiness happens only if the study recommends it, and only after the study is delivered." },
    ],
    related: [
      TOOLS.ready,
      TOOLS.gift,
      { label: "Capital campaign timeline", href: "/guides/capital-campaign-timeline" },
    ],
  },
  "how-do-you-reactivate-lapsed-donors": {
    lead: "Reactivate lapsed donors with a separate segment, a thank-you for past support, and a personal invitation to return. Do not fold them into the standard annual appeal. Silence is often a stewardship miss, not proof that the donor stopped caring.",
    sections: [
      {
        heading: "Lapsed donor reactivation calls",
        body: [
          "Catapult builds a Reactivate segment, typically donors whose last meaningful gift is many months or years old, and reaches them with a preferred-channel message, a thank-you call, and a personal invitation. In a faith-based case, that segment achieved a 32% higher response rate than the historical benchmark.",
          "Lapsed reactivation calls work when the caller knows the last gift and does not open with a generic we-miss-you script.",
        ],
      },
      {
        heading: "What not to do",
        bullets: [
          "Do not mail lapsed donors the same appeal current donors receive.",
          "Do not discount the ask as a bribe to return.",
          "Do not skip the thank-you.",
        ],
        serviceLink: { lead: "For staffed reactivation calling, review", label: "telefundraising", href: "/services/telefundraising" },
      },
    ],
    faqs: [
      { question: "When is a donor lapsed?", answer: "Definitions vary by organization. A practical rule is a donor whose last gift is outside the normal giving cycle, especially if the last gift was meaningful." },
      { question: "Should reactivation be a phone program?", answer: "Phone works well because the caller can thank, listen, and ask. Mail alone often repeats the message that already failed." },
    ],
    related: [
      { label: "Lapsed donor reactivation article", href: "/blog/lapsed-donor-reactivation-win-back-your-database" },
      { label: "Why donors stop giving", href: "/answers/why-do-donors-stop-giving" },
      { label: "Mid-level donor case study", href: "/insights/case-studies/mid-level-donor-engagement-faith-based-organization" },
    ],
  },
};

export function applyAnswerDepth(answer: Answer): Answer {
  const depth = ANSWER_DEPTH[answer.slug];
  if (!depth) return answer;
  const related = [...(depth.related ?? []), ...answer.related].filter(
    (link, index, all) => all.findIndex((item) => item.href === link.href) === index,
  );
  return {
    ...answer,
    lastModified: depth.lastModified ?? "2026-12-30",
    answer: [depth.lead, ...answer.answer],
    sections: [...(answer.sections ?? []), ...depth.sections],
    faqs: depth.faqs,
    related,
  };
}
