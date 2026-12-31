import Link from "next/link";
import { ArrowRight, CalendarCheck, Clock3, Mail, MapPin, Phone } from "lucide-react";
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import {
  FIRM_EMAIL,
  FIRM_PHONE,
  FIRM_PHONE_HREF,
  MEETING_LINK,
  SERVICE_LINKS,
} from "@/lib/constants";
import { type LocationPageData } from "@/lib/locations";
import { SITE_URL } from "@/lib/seo";

export function LocationPage({ location }: { location: LocationPageData }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["ProfessionalService", "LocalBusiness"],
        "@id": `${SITE_URL}${location.path}#localbusiness`,
        name: location.officeName,
        url: `${SITE_URL}${location.path}`,
        telephone: FIRM_PHONE,
        email: FIRM_EMAIL,
        parentOrganization: { "@id": `${SITE_URL}/#organization` },
        address: {
          "@type": "PostalAddress",
          ...(location.streetAddress ? { streetAddress: location.streetAddress } : {}),
          addressLocality: location.addressLocality,
          addressRegion: location.addressRegion,
          ...(location.postalCode ? { postalCode: location.postalCode } : {}),
          addressCountry: "US",
        },
        areaServed: location.areaServed.map((name) => ({ "@type": "Place", name })),
        openingHoursSpecification: location.openingHours.map((spec) => ({
          "@type": "OpeningHoursSpecification",
          dayOfWeek: spec.dayOfWeek,
          opens: spec.opens,
          closes: spec.closes,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: location.h1, item: `${SITE_URL}${location.path}` },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: location.faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: { "@type": "Answer", text: faq.answer },
        })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <PageHero
        eyebrowInHeading
        eyebrow={location.eyebrow}
        title={location.h1}
        description={location.heroDescription}
      />

      <section className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <div className="space-y-5 text-lg leading-relaxed text-[rgb(var(--ink))]/75">
          {location.intro.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>

      <section className="border-y border-[rgb(var(--line))] bg-white py-14 lg:py-16">
        <div className="mx-auto max-w-5xl px-6 lg:px-10">
          <p className="font-display text-xl uppercase tracking-[0.25em] text-[rgb(var(--brass))]">Services</p>
          <h2 className="mt-4 font-display text-4xl text-[rgb(var(--navy))]">
            Fundraising counsel for this region
          </h2>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgb(var(--ink))]/75">
            Catapult offers the same services in every market: capital campaigns, feasibility studies,
            major gifts, mid-level donors, planned giving, telefundraising, and board development.
          </p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {SERVICE_LINKS.map((service) => (
              <li key={service.href}>
                <Link
                  href={service.href}
                  className="flex items-center justify-between rounded-2xl border border-[rgb(var(--line))] bg-[rgb(var(--paper))] px-5 py-4 font-semibold text-[rgb(var(--navy))] hover:border-[rgb(var(--brass))]"
                >
                  {service.label}
                  <ArrowRight className="h-4 w-4 text-[rgb(var(--brass))]" />
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/services/capital-campaign"
                className="flex items-center justify-between rounded-2xl border border-[rgb(var(--line))] bg-[rgb(var(--paper))] px-5 py-4 font-semibold text-[rgb(var(--navy))] hover:border-[rgb(var(--brass))]"
              >
                Major gifts in a capital campaign
                <ArrowRight className="h-4 w-4 text-[rgb(var(--brass))]" />
              </Link>
            </li>
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-14 lg:px-10 lg:py-16">
        <p className="font-display text-xl uppercase tracking-[0.25em] text-[rgb(var(--brass))]">Local proof</p>
        <h2 className="mt-4 font-display text-4xl text-[rgb(var(--navy))]">{location.proofHeading}</h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgb(var(--ink))]/75">{location.proofIntro}</p>
        <div className="mt-10 space-y-8">
          {location.proof.map((item) => (
            <article key={item.title} className="rounded-2xl border border-[rgb(var(--line))] bg-white p-8">
              <h3 className="font-display text-2xl text-[rgb(var(--navy))]">{item.title}</h3>
              <p className="mt-4 text-lg leading-relaxed text-[rgb(var(--ink))]/75">{item.body}</p>
              <Link
                href={item.href}
                className="mt-5 inline-flex items-center gap-2 font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4"
              >
                {item.label}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          ))}
        </div>
        <p className="mt-8 text-lg leading-relaxed text-[rgb(var(--ink))]/75">
          Across all markets, Catapult clients have more than $2 billion raised over the last ten years, and $400M+ in active campaigns. See the{" "}
          <Link href="/results" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">
            results overview
          </Link>{" "}
          and the full set of{" "}
          <Link href="/insights/case-studies" className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">
            case studies
          </Link>
          .
        </p>
      </section>

      <section className="border-y border-[rgb(var(--line))] bg-[rgb(var(--paper))] py-14 lg:py-16">
        <div className="mx-auto grid max-w-5xl gap-10 px-6 lg:grid-cols-2 lg:px-10">
          <div>
            <p className="font-display text-xl uppercase tracking-[0.25em] text-[rgb(var(--brass))]">Office</p>
            <h2 className="mt-4 font-display text-4xl text-[rgb(var(--navy))]">{location.officeName}</h2>
            <ul className="mt-6 space-y-4 text-lg text-[rgb(var(--ink))]/80">
              <li className="flex items-start gap-3">
                <MapPin className="mt-1 h-5 w-5 shrink-0 text-[rgb(var(--brass))]" />
                <span>
                  {location.addressLines.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Phone className="mt-1 h-5 w-5 shrink-0 text-[rgb(var(--brass))]" />
                <a href={`tel:${FIRM_PHONE_HREF}`} className="font-semibold text-[rgb(var(--navy))]">
                  {FIRM_PHONE}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <Mail className="mt-1 h-5 w-5 shrink-0 text-[rgb(var(--brass))]" />
                <a href={`mailto:${FIRM_EMAIL}`} className="font-semibold text-[rgb(var(--navy))]">
                  {FIRM_EMAIL}
                </a>
              </li>
              <li className="flex items-start gap-3">
                <Clock3 className="mt-1 h-5 w-5 shrink-0 text-[rgb(var(--brass))]" />
                <span>
                  {location.hours.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </span>
              </li>
            </ul>
          </div>
          <div className="rounded-2xl bg-[rgb(var(--navy))] p-8 text-[rgb(var(--paper))]">
            <h2 className="font-display text-3xl">Talk with a campaign consultant</h2>
            <p className="mt-4 text-[rgb(var(--paper))]/75">
              Tell us the goal you are considering, where the campaign stands, and the timeline your
              board is working toward. We respond within one business day.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href={MEETING_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[rgb(var(--brass))] px-6 py-3 text-sm font-semibold text-[rgb(var(--navy-deep))]"
              >
                <CalendarCheck className="h-4 w-4" />
                Book a 20-minute call
              </a>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full border border-[rgb(var(--paper))]/30 px-6 py-3 text-sm font-semibold"
              >
                Contact form
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 py-14 lg:px-10">
        <p className="font-display text-xl uppercase tracking-[0.25em] text-[rgb(var(--brass))]">Free resources</p>
        <h2 className="mt-4 font-display text-4xl text-[rgb(var(--navy))]">Webinars and planning tools</h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[rgb(var(--ink))]/75">
          The 2027 webinars are free, and each is CFRE-approved for 1 point. The first session is
          Wednesday, January 20, 2027, 11:30–12:30 PT, “Before You Launch: Is Your Capital Campaign
          Goal Achievable?” with Anthony Alonso. The free Campaign Readiness Assessment is a quick
          self-check you can take anytime. It is not a campaign readiness phase, and it does not
          replace a feasibility study.
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {[
            { href: "/webinars", label: "2027 webinar series" },
            { href: "/resources/campaign-readiness-assessment", label: "Campaign Readiness Assessment" },
            { href: "/resources/gift-chart-calculator", label: "Gift Chart Calculator" },
            { href: "/resources/donor-loyalty-assessment", label: "Donor Loyalty Assessment" },
            { href: "/resources", label: "All free tools" },
            { href: "/guides/capital-campaign-timeline", label: "Capital campaign timeline guide" },
          ].map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex items-center justify-between rounded-2xl border border-[rgb(var(--line))] bg-white px-5 py-4 font-semibold text-[rgb(var(--navy))] hover:border-[rgb(var(--brass))]"
              >
                {item.label}
                <ArrowRight className="h-4 w-4 text-[rgb(var(--brass))]" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-[rgb(var(--line))] bg-white py-14 lg:py-16">
        <div className="mx-auto max-w-4xl px-6 lg:px-10">
          <p className="font-display text-xl uppercase tracking-[0.25em] text-[rgb(var(--brass))]">FAQ</p>
          <h2 className="mt-4 font-display text-4xl text-[rgb(var(--navy))]">Questions about this office</h2>
          <dl className="mt-8 space-y-8">
            {location.faqs.map((faq) => (
              <div key={faq.question}>
                <dt className="font-display text-2xl text-[rgb(var(--navy))]">{faq.question}</dt>
                <dd className="mt-3 text-lg leading-relaxed text-[rgb(var(--ink))]/75">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <CtaBand
        heading="Start a conversation about your campaign"
        description="Share the goal, the project, and the timeline. We will tell you whether a feasibility study, campaign counsel, or a donor program is the right first step."
        contactLabel="Contact Catapult"
      />
    </>
  );
}
