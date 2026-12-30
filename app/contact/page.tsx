import { PageHero } from "@/components/page-hero";
import { ContactForm } from "@/components/contact-form";
import { Phone, Mail, MapPin, CalendarCheck, ArrowRight } from "lucide-react";
import { socialTags } from "@/lib/seo";
import { LOCATION_LINKS } from "@/lib/locations";
import Link from "next/link";
import {
  FIRM_PHONE,
  FIRM_PHONE_HREF,
  FIRM_EMAIL,
  FIRM_ADDRESS_LINES,
  TOTOWA_ADDRESS_LINES,
  CORPUS_CHRISTI_LOCATION,
  MEETING_LINK,
} from "@/lib/constants";

const SITE_URL = "https://www.catapultfr.com";

export const metadata = {
  title: { absolute: "Contact Henderson Fundraising Consultants" },
  description:
    "Contact Catapult Fundraising in Henderson, NV about capital campaigns, donor engagement, calling programs, or legacy giving. We reply in one business day.",
  keywords: [
    "contact fundraising consultant",
    "nonprofit fundraising consultation",
    "Henderson NV fundraising firm",
  ],
  alternates: { canonical: "/contact" },
  ...socialTags({
    title: "Contact Henderson Fundraising Consultants",
    description: "Contact Catapult Fundraising in Henderson, NV about capital campaigns, donor engagement, calling programs, or legacy giving. We reply in one business day.",
    path: "/contact",
  }),
};

const FAQS = [
  {
    question: "How quickly does Catapult Fundraising respond to inquiries?",
    answer:
      "We respond to every inquiry within one business day, whether you're exploring a feasibility study, launching a public-phase calling program, or building a mid-level donor pipeline.",
  },
  {
    question: "What areas does Catapult Fundraising serve?",
    answer:
      "Catapult Fundraising is headquartered in Henderson, Nevada, with additional locations in New Jersey and Texas, and we work with nonprofit clients nationwide on capital campaigns, legacy giving, donor engagement, and annual fund calling.",
  },
  {
    question: "What should I include when reaching out to Catapult?",
    answer:
      "Let us know your organization's mission, the type of program you're considering (capital campaign, legacy giving, donor engagement, or annual fund calling), and your rough timeline so we can point you to the right consultant.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ContactPage",
      "@id": `${SITE_URL}/contact#webpage`,
      url: `${SITE_URL}/contact`,
      name: "Contact | Catapult Fundraising",
      isPartOf: { "@id": `${SITE_URL}/#organization` },
      about: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Contact", item: `${SITE_URL}/contact` },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQS.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    },
  ],
};

export default function ContactPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHero
        eyebrowInHeading
        eyebrow="Contact Catapult Fundraising"
        title="Let's talk about growing your donor base."
        description="Whether you're exploring a feasibility study, launching a public-phase calling program, building a mid-level donor pipeline, or growing legacy gifts, we respond to every inquiry within one business day."
      />

      <section className="mx-auto max-w-7xl px-6 py-14 lg:px-10 lg:py-16">
        <div className="grid gap-14 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-1">
            {/* Self-serve scheduling for visitors who would rather pick a time
                than wait on a reply to the form. */}
            <a
              href={MEETING_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-3 rounded-2xl bg-[rgb(var(--navy))] p-6 text-[rgb(var(--paper))] transition-transform hover:scale-[1.01]"
            >
              <span className="flex items-start gap-3">
                <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-[rgb(var(--brass-light))]" />
                <span>
                  <span className="block font-display text-xl">Book a 20-minute call</span>
                  <span className="mt-1 block text-sm text-[rgb(var(--paper))]/70">
                    Pick a time on our calendar. No form required.
                  </span>
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-[rgb(var(--brass-light))] transition-transform group-hover:translate-x-1" />
            </a>

            <div className="flex items-start gap-3">
              <Phone className="mt-1 h-5 w-5 shrink-0 text-[rgb(var(--brass))]" />
              <div>
                <p className="text-[17.5px] font-semibold uppercase tracking-wider text-[rgb(var(--ink))]/50">Call us</p>
                <a href={`tel:${FIRM_PHONE_HREF}`} className="font-display text-[25px] text-[rgb(var(--navy))]">
                  {FIRM_PHONE}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="mt-1 h-5 w-5 shrink-0 text-[rgb(var(--brass))]" />
              <div>
                <p className="text-[17.5px] font-semibold uppercase tracking-wider text-[rgb(var(--ink))]/50">Email us</p>
                <a href={`mailto:${FIRM_EMAIL}`} className="font-display text-[25px] text-[rgb(var(--navy))]">
                  {FIRM_EMAIL}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-[rgb(var(--brass))]" />
              <div>
                <p className="text-[17.5px] font-semibold uppercase tracking-wider text-[rgb(var(--ink))]/50">Visit us</p>
                <p className="font-display text-lg text-[rgb(var(--navy))]">
                  {FIRM_ADDRESS_LINES.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </p>
                <p className="mt-4 font-display text-lg text-[rgb(var(--navy))]">
                  {TOTOWA_ADDRESS_LINES.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </p>
                <p className="mt-4 font-display text-lg text-[rgb(var(--navy))]">
                  {CORPUS_CHRISTI_LOCATION}
                </p>
                <ul className="mt-5 space-y-2 text-sm">
                  {LOCATION_LINKS.map((location) => (
                    <li key={location.href}>
                      <Link
                        href={location.href}
                        className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4 hover:text-[rgb(var(--brass))]"
                      >
                        {location.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div id="contact-form" className="scroll-mt-28 lg:col-span-2">
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}
