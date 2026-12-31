import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ANSWERS } from "@/lib/answers";
import { CASE_STUDIES } from "@/lib/case-studies";
import { POSTS } from "./posts";
import { GUIDE_SLUGS, publishedGuides } from "./guides";
import { isPostPublished } from "./post-publish";

/** Hidden on purpose: keep the route, but never list or link it. */
export const HIDDEN_BLOG_SLUGS = new Set(["catapult-vs-fundraising-consultants"]);

export const STATIC_PUBLIC_ROUTES = [
  "",
  "/about",
  "/our-team",
  "/contact",
  "/results",
  "/apply",
  "/resources",
  "/resources/gift-chart-calculator",
  "/resources/campaign-readiness-assessment",
  "/resources/donor-loyalty-assessment",
  "/services/capital-campaign",
  "/services/feasibility-study",
  "/services/capital-campaign/education",
  "/services/capital-campaign/churches",
  "/services/capital-campaign/social-service",
  "/services/capital-campaign/healthcare",
  "/services/planned-giving",
  "/services/mid-level-donor-program",
  "/services/telefundraising",
  "/rnl-calling-program-alternative",
  "/services/board-development",
  "/insights",
  "/webinars",
  "/insights/case-studies",
  "/blog",
  "/guides",
  "/answers",
  "/locations/las-vegas-henderson-nv",
  "/locations/new-jersey",
  "/locations/corpus-christi-south-texas",
] as const;

export function blogRoutes(now?: Date): string[] {
  const dir = join(process.cwd(), "app/blog");
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => {
      if (!entry.isDirectory() || HIDDEN_BLOG_SLUGS.has(entry.name) || GUIDE_SLUGS.has(entry.name)) return false;
      const post = POSTS.find((item) => item.slug === entry.name);
      return !post || isPostPublished(post.date, now);
    })
    .map((entry) => `/blog/${entry.name}`)
    .sort();
}

export function guideRoutes(now?: Date): string[] {
  return publishedGuides(now).map((guide) => `/guides/${guide.slug}`);
}

export function publicRoutes(): string[] {
  return [
    ...STATIC_PUBLIC_ROUTES,
    ...CASE_STUDIES.map((cs) => `/insights/case-studies/${cs.slug}`),
    ...blogRoutes(),
    ...guideRoutes(),
    ...ANSWERS.map((answer) => `/answers/${answer.slug}`),
  ];
}
