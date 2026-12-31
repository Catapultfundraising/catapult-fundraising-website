import type { MetadataRoute } from "next";
import { POSTS } from "@/lib/posts";
import { publicRoutes } from "@/lib/public-routes";
import { SITE_URL } from "@/lib/seo";

export const revalidate = 3600;

const HIGH_PRIORITY_WEEKLY = new Set([
  "/services/capital-campaign",
  "/services/feasibility-study",
  "/services/capital-campaign/education",
  "/services/capital-campaign/churches",
  "/services/capital-campaign/social-service",
  "/services/capital-campaign/healthcare",
  "/services/planned-giving",
  "/services/mid-level-donor-program",
  "/services/telefundraising",
  "/services/board-development",
]);

const SUPPORTING_MONTHLY = new Set(["/about", "/our-team", "/contact", "/results"]);

function priorityFor(route: string): number {
  if (route === "") return 1;
  if (HIGH_PRIORITY_WEEKLY.has(route)) return 0.9;
  if (SUPPORTING_MONTHLY.has(route)) return 0.8;
  if (route === "/insights" || route === "/blog" || route === "/insights/case-studies") return 0.7;
  return 0.6;
}

function frequencyFor(route: string): "weekly" | "monthly" {
  if (route === "" || HIGH_PRIORITY_WEEKLY.has(route)) return "weekly";
  return "monthly";
}

// Real last-edited dates per route, instead of stamping every URL with the
// current build time. A sitemap where every page always says "modified
// today" is a well-known freshness-signal red flag that search engines
// increasingly discount -- accurate dates are a stronger, more trustworthy
// signal. Every date below was pulled from this route's own page file's
// real git history (or the shared data file it renders from, for the
// dynamic /answers and case-study routes), not guessed. FALLBACK_DATE
// covers any future route added here without a matching entry -- update
// this map whenever a route's content actually changes rather than relying
// on the fallback.
const ROUTE_LAST_MODIFIED: Record<string, string> = {
  "/blog/one-mission-two-cases-for-support": "2026-12-24",
  "/blog/donor-advised-fund-gifts-know-your-donors": "2026-12-14",
  "": "2026-12-30",
  "/about": "2026-12-30",
  "/our-team": "2026-12-30",
  "/contact": "2026-12-30",
  "/results": "2026-12-30",
  "/apply": "2026-09-25",
  "/services/capital-campaign": "2026-12-30",
  "/services/feasibility-study": "2026-12-30",
  "/services/capital-campaign/education": "2026-12-30",
  "/services/capital-campaign/churches": "2026-12-30",
  "/services/capital-campaign/social-service": "2026-12-30",
  "/services/capital-campaign/healthcare": "2026-12-30",
  "/services/planned-giving": "2026-12-30",
  "/services/mid-level-donor-program": "2026-12-30",
  "/services/telefundraising": "2026-12-30",
  "/rnl-calling-program-alternative": "2026-11-17",
  "/services/board-development": "2026-12-30",
  "/resources": "2026-12-30",
  "/resources/gift-chart-calculator": "2026-12-30",
  "/resources/campaign-readiness-assessment": "2026-12-30",
  "/resources/donor-loyalty-assessment": "2026-12-30",
  "/insights": "2026-12-30",
  "/webinars": "2026-12-30",
  "/insights/case-studies": "2026-12-30",
  "/insights/case-studies/legacy-call-northeast-university": "2026-12-30",
  "/insights/case-studies/legacy-call-new-jersey-hospital": "2026-12-30",
  "/insights/case-studies/legacy-calls-hill-school": "2026-12-30",
  "/insights/case-studies/legacy-call-international-ministry": "2026-12-30",
  "/insights/case-studies/legacy-call-presidential-library": "2026-12-30",
  "/insights/case-studies/af-connect-special-olympics-indiana": "2026-12-30",
  "/insights/case-studies/salvation-army-southern-nevada-capital-campaign": "2026-12-30",
  "/insights/case-studies/capital-campaign-rmhc-south-texas": "2026-12-30",
  "/insights/case-studies/legacy-call-pbs-kvie": "2026-12-30",
  "/insights/case-studies/mid-level-donor-engagement-faith-based-organization": "2026-12-30",
  "/insights/case-studies/engaging-hidden-donor-potential-performing-arts-organization": "2026-12-30",
  "/blog": "2026-12-12",
  "/blog/christmas-tamale-fundraising-lessons": "2026-12-12",
  "/blog/2027-capital-campaign-goal-achievable": "2026-12-30",
  "/blog/give-get-or-grow-board-fundraising-retreat": "2026-12-30",
  "/blog/what-to-put-in-a-campaign-solicitors-portfolio": "2026-12-30",
  "/blog/year-end-donor-retention-90-day-plan": "2026-12-30",
  "/blog/mission-before-recognition": "2026-11-18",
  "/blog/sustainable-fundraising-diversified-revenue": "2026-11-17",
  "/blog/charitable-gift-annuities-loyal-donors": "2026-12-30",
  "/blog/dont-ask-at-the-party-cultivation-events-major-donors": "2026-10-30",
  "/blog/five-donors-by-10am-mid-level-giving": "2026-10-24",
  "/blog/is-the-phonathon-dead": "2026-12-30",
  "/blog/donor-engagement-strategies-mid-level-donors": "2026-10-17",
  "/blog/how-to-start-a-planned-giving-program": "2026-12-30",
  "/blog/capital-campaign-lead-gift-prospects": "2026-12-30",
  "/blog/annual-fund-donor-relationships-lasting-philanthropy": "2026-12-30",
  "/blog/new-charitable-deduction-2026-donor-conversation": "2026-09-25",
  "/blog/planned-giving-loyalty-jeff-grandy-first-day-podcast": "2026-12-30",
  "/blog/lapsed-donor-reactivation-win-back-your-database": "2026-12-30",
  "/blog/why-people-give-trust-connection-moment-to-act": "2026-09-12",
  "/blog/why-a-feasibility-study-matters-before-a-capital-campaign": "2026-12-30",
  "/blog/giving-usa-2026-record-giving-wealth-transfer": "2026-08-29",
  "/blog/how-much-does-a-capital-campaign-cost": "2026-11-30",
  "/blog/capital-campaign-donor-engagement-legacy-giving-best-practices": "2026-08-12",
  "/blog/understanding-latino-philanthropy": "2026-08-29",
  "/blog/the-ask-ladder-structuring-a-major-gift-solicitation": "2026-08-29",
  "/blog/planning-a-capital-campaign-gift-chart-quiet-phase": "2026-09-26",
  "/blog/growing-your-legacy-society-why-arent-we-asking": "2026-12-30",
  "/blog/seven-touchpoints-donor-loyalty-between-asks": "2026-08-29",
  "/blog/key-steps-for-soliciting-major-donors": "2026-08-29",
  "/blog/how-to-effectively-use-the-phone-today": "2026-08-29",
  "/blog/multi-channel-fundraising-are-you-missing-the-mark": "2026-08-29",
  "/blog/the-state-of-fundraising-in-nevada": "2026-08-29",
  "/blog/national-make-a-will-month-planned-giving-conversation": "2026-12-30",
  "/answers": "2026-12-30",
  "/answers/is-my-nonprofit-ready-for-a-capital-campaign": "2026-12-30",
  "/answers/how-do-you-choose-a-capital-campaign-consulting-firm": "2026-12-30",
  "/answers/how-much-does-a-capital-campaign-consultant-cost": "2026-12-30",
  "/answers/what-is-a-capital-campaign-feasibility-study": "2026-12-30",
  "/answers/how-much-does-a-feasibility-study-cost": "2026-12-30",
  "/answers/biggest-capital-campaign-mistakes": "2026-12-30",
  "/answers/how-do-you-plan-and-conduct-a-capital-campaign": "2026-12-30",
  "/answers/how-long-does-a-capital-campaign-take": "2026-12-30",
  "/answers/what-is-the-quiet-phase-of-a-capital-campaign": "2026-12-30",
  "/locations/las-vegas-henderson-nv": "2026-12-30",
  "/locations/new-jersey": "2026-12-30",
  "/locations/corpus-christi-south-texas": "2026-12-30",
  "/guides": "2026-12-31",
  "/guides/capital-campaign-timeline": "2026-12-31",
  "/guides/capital-campaign-case-for-support": "2027-01-13",
  "/guides/capital-campaign-budget": "2027-02-10",
};

// Legacy fallback for answers without a route-specific last-edited date.
// Content edits to individual answers belong in ROUTE_LAST_MODIFIED above.
const ANSWERS_LAST_MODIFIED = "2026-10-07";

const FALLBACK_DATE = "2026-08-29";

const POST_DATES = Object.fromEntries(POSTS.map((post) => [`/blog/${post.slug}`, post.date]));

function lastModifiedFor(route: string): Date {
  if (ROUTE_LAST_MODIFIED[route]) return new Date(ROUTE_LAST_MODIFIED[route]);
  if (POST_DATES[route]) return new Date(POST_DATES[route]);
  if (route.startsWith("/answers/")) return new Date(ANSWERS_LAST_MODIFIED);
  return new Date(FALLBACK_DATE);
}

export default function sitemap(): MetadataRoute.Sitemap {
  // Built from the same content sources as the pages: static marketing
  // routes, every case study, every public blog folder, and every answer.
  // The hidden comparison article is omitted here and stays noindex.
  const routes = publicRoutes();

  return routes.map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: lastModifiedFor(route),
    changeFrequency: frequencyFor(route),
    priority: priorityFor(route),
  }));
}
