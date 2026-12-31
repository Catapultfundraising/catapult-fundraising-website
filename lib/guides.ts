import { isPostPublished } from "./post-publish";

export interface Guide {
  slug: string;
  title: string;
  description: string;
  date: string;
  dateLabel: string;
  readTime: string;
  image: string;
  alt: string;
}

export const GUIDES: Guide[] = [
  {
    slug: "capital-campaign-budget",
    title: "How to Budget a Capital Campaign",
    description:
      "A capital campaign needs its own operating budget, separate from the project. The feasibility study is the first expense to consider.",
    date: "2027-02-10",
    dateLabel: "February 10, 2027",
    readTime: "12 min read",
    image: "/blog/capital-campaign-budget/hero.jpg",
    alt: "A calculator, a blank budget sheet, a pencil, a coffee cup, and a navy notebook on a planning table",
  },
  {
    slug: "capital-campaign-case-for-support",
    title: "How to Write a Capital Campaign Case for Support",
    description:
      "A case for support is the argument behind the campaign. The feasibility study tests that draft before it is put in front of donors.",
    date: "2027-01-13",
    dateLabel: "January 13, 2027",
    readTime: "12 min read",
    image: "/blog/capital-campaign-case-for-support/hero.jpg",
    alt: "A draft case for support, a fountain pen, a navy notebook, and a brass paperweight on a planning table",
  },
  {
    slug: "capital-campaign-timeline",
    title: "Capital campaign timeline: a month-by-month planning guide",
    description:
      "A practical capital campaign timeline: feasibility study first, then readiness only if the study recommends it, then planning, the quiet phase, and stewardship.",
    date: "2026-12-30",
    dateLabel: "December 30, 2026",
    readTime: "10 min read",
    image: "/guides/capital-campaign-timeline/hero.jpg",
    alt: "A planning table with a blank wall calendar, a gift-chart worksheet, a pencil, and a coffee cup",
  },
];

export const GUIDE_SLUGS = new Set(GUIDES.map((guide) => guide.slug));

export function guideHref(slug: string): string {
  return `/guides/${slug}`;
}

export function publishedGuides(now?: Date): Guide[] {
  return GUIDES.filter((guide) => isPostPublished(guide.date, now)).sort(
    (a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug),
  );
}

export function publishedGuide(slug: string, now?: Date): Guide | undefined {
  const guide = GUIDES.find((item) => item.slug === slug);
  if (!guide || !isPostPublished(guide.date, now)) return undefined;
  return guide;
}
