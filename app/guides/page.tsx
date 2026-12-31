import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { publishedGuides } from "@/lib/guides";
import { GuidesComingNext } from "@/components/guide-next";

const SITE_URL = "https://www.catapultfr.com";
const PAGE_TITLE = "Campaign Guides | Catapult";
const PAGE_DESCRIPTION =
  "A new guide every month on planning and running a capital campaign, from the Catapult Fundraising team.";

export const revalidate = 3600;

export const metadata = {
  title: { absolute: PAGE_TITLE },
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/guides" },
  openGraph: {
    type: "website",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/guides`,
  },
  twitter: {
    card: "summary_large_image",
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
  },
};

export default function GuidesIndexPage() {
  const guides = publishedGuides();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Campaign Guides",
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/guides`,
    isPartOf: { "@id": `${SITE_URL}/#organization` },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: guides.map((guide, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${SITE_URL}/guides/${guide.slug}`,
        name: guide.title,
      })),
    },
  };
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Campaign Guides", item: `${SITE_URL}/guides` },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <PageHero
        eyebrow="Campaign Guides"
        title="Campaign Guides"
        description="A new guide every month on planning and running a capital campaign, from the Catapult Fundraising team."
      />

      <section className="mx-auto max-w-5xl px-6 py-14 lg:px-10 lg:py-16">
        <p className="max-w-3xl text-lg leading-relaxed text-[rgb(var(--ink))]/70">
          These guides are for boards deciding how to run a capital campaign. Each one takes a piece of the work and says plainly what Catapult tells clients, starting with the feasibility study.
        </p>
        <div className="mt-10 space-y-8">
          {guides.map((guide) => (
            <Link
              key={guide.slug}
              href={`/guides/${guide.slug}`}
              className="group block rounded-2xl border border-[rgb(var(--line))] bg-white p-6 transition-colors hover:border-[rgb(var(--brass))] sm:p-8"
            >
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
                <div className="relative aspect-[3/2] w-full shrink-0 overflow-hidden rounded-2xl sm:w-48 lg:w-56">
                  <Image
                    src={guide.image}
                    alt={guide.alt}
                    fill
                    sizes="(max-width: 640px) 100vw, 224px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">
                    <time dateTime={guide.date}>{guide.dateLabel}</time> · {guide.readTime}
                  </p>
                  <h2 className="mt-3 font-display text-2xl text-[rgb(var(--navy))] sm:text-3xl">{guide.title}</h2>
                  <p className="mt-4 text-lg leading-relaxed text-[rgb(var(--ink))]/70">{guide.description}</p>
                  <span className="mt-6 inline-flex items-center gap-2 font-semibold text-[rgb(var(--navy))]">
                    Read the guide
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
        <div className="mt-10">
          <GuidesComingNext />
        </div>
        <div className="mt-12 flex flex-col gap-4 sm:flex-row">
          <Link
            href="/webinars"
            className="inline-flex items-center gap-2 font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-8"
          >
            See the 2027 webinars
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/contact#contact-form"
            className="inline-flex items-center gap-2 font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-8"
          >
            Start a conversation
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
