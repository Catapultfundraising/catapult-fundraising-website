import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CtaBand } from "@/components/cta-band";
import { AnswerParagraph } from "@/components/answer-paragraph";
import { ANSWERS, getAnswerBySlug } from "@/lib/answers";
import { TestimonialQuote } from "@/components/testimonial-quote";
import { testimonialsFor } from "@/lib/testimonials";
import { socialTags } from "@/lib/seo";

// Heading anchors, so the in-page contents list on the longer answers links
// to its sections and answer engines can cite a specific section.
function headingId(heading: string) {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const SITE_URL = "https://www.catapultfr.com";
// Every /answers page renders from this one shared data file, so they all
// share its own last-real-edit date rather than needing a per-question
// publish calendar. Surfaced both in the FAQPage schema's dateModified and
// as visible on-page text -- answer engines and human readers alike weigh
// a dated source over an undated one when picking between two sources that
// say the same thing.
const ANSWERS_LAST_MODIFIED = "2026-11-09";
const ANSWERS_LAST_MODIFIED_DISPLAY = "November 9, 2026";

export function generateStaticParams() {
  return ANSWERS.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const a = getAnswerBySlug(slug);
  if (!a) return {};
  return {
    // `title: { absolute: ... }` bypasses the root layout's
    // `"%s | Catapult Fundraising"` template entirely, rather than letting
    // it append the 23-character brand suffix on top of these titles. That
    // suffix pushed several of these titles well past the ~60-character
    // point where Google truncates a result mid-sentence (one hit 125
    // characters). These are AEO-first answer pages already carrying
    // "Catapult Fundraising" in their own on-page content, so the suffix
    // was redundant, not identifying. `metaTitle` (a hand-shortened title
    // for the handful of questions whose full phrasing runs long) falls
    // back to the full on-page question when a page doesn't need one.
    title: { absolute: a.metaTitle ?? a.question },
    description: a.metaDescription ?? a.answer[0],
    alternates: { canonical: `/answers/${a.slug}` },
    ...socialTags({
      title: a.metaTitle ?? a.question,
      description: a.metaDescription ?? a.answer[0],
      path: `/answers/${a.slug}`,
    }),
  };
}

export default async function AnswerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const a = getAnswerBySlug(slug);
  if (!a) notFound();

  const testimonials = a.slug === "how-do-you-build-a-major-gifts-program"
    ? testimonialsFor("major-gifts")
    : [];

  const lastModified = a.lastModified ?? ANSWERS_LAST_MODIFIED;
  const lastModifiedDisplay = a.lastModified
    ? new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(a.lastModified))
    : ANSWERS_LAST_MODIFIED_DISPLAY;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        dateModified: lastModified,
        mainEntity: [
          {
            "@type": "Question",
            name: a.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: a.answer.join(" "),
              dateModified: lastModified,
            },
          },
          ...(a.faqs ?? []).map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: { "@type": "Answer", text: faq.answer },
          })),
        ],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Fundraising Questions, Answered", item: `${SITE_URL}/answers` },
          { "@type": "ListItem", position: 3, name: a.question, item: `${SITE_URL}/answers/${a.slug}` },
        ],
      },
    ],
  };

  // A handful of other questions in the same pillar, so answer engines and
  // human readers alike have a next place to go without needing the (not
  // present) nav menu.
  const more = ANSWERS.filter((x) => x.pillar === a.pillar && x.slug !== a.slug).slice(0, 4);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="bg-[rgb(var(--navy))] py-10 text-[rgb(var(--paper))] lg:py-14">
        <div className="mx-auto max-w-4xl px-6 lg:px-10">
          <p className="font-display text-base uppercase tracking-[0.25em] text-[rgb(var(--brass-light))] sm:text-lg">
            {a.pillar}
          </p>
          <h1 className="mt-4 font-display text-4xl tracking-tight text-balance sm:text-5xl">{a.question}</h1>
        </div>
      </section>

      <article className="mx-auto max-w-3xl px-6 py-14 lg:px-10 lg:py-16">
        <Link
          href="/answers"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[rgb(var(--navy))]/60 hover:text-[rgb(var(--navy))]"
        >
          <ArrowLeft className="h-4 w-4" />
          More fundraising questions, answered
        </Link>

        <p className="mt-4 text-xs uppercase tracking-wider text-[rgb(var(--ink))]/40">
          Last updated {lastModifiedDisplay}
        </p>

        <div className="mt-8 space-y-5">
          {a.answer.map((para, i) => (
            <p key={i} className="text-lg leading-relaxed text-[rgb(var(--ink))]/75">
              <AnswerParagraph text={para} links={i === 0 ? a.introLinks : a.answerLinks} />
            </p>
          ))}
        </div>

        {a.primaryService && (
          <div className="mt-8 rounded-2xl border border-[rgb(var(--line))] border-l-4 border-l-[rgb(var(--brass))] bg-white p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">
              Catapult service
            </p>
            <p className="mt-2 text-lg leading-relaxed text-[rgb(var(--ink))]/75">
              <Link
                href={a.primaryService.href}
                className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/40 decoration-2 underline-offset-4 hover:decoration-[rgb(var(--brass))]"
              >
                {a.primaryService.label}
              </Link>
              . {a.primaryService.blurb}
            </p>
          </div>
        )}

        {a.sections && a.sections.length > 0 && (
          <>
            <nav
              aria-label="On this page"
              className="mt-10 rounded-2xl border border-[rgb(var(--line))] bg-white p-6"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">
                On this page
              </p>
              <ul className="mt-3 space-y-1.5">
                {a.sections.map((sec) => (
                  <li key={sec.heading}>
                    <a
                      href={`#${headingId(sec.heading)}`}
                      className="text-[17px] text-[rgb(var(--navy))]/80 underline decoration-[rgb(var(--brass))]/30 decoration-2 underline-offset-4 hover:text-[rgb(var(--navy))] hover:decoration-[rgb(var(--brass))]"
                    >
                      {sec.heading}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="mt-12 space-y-12">
              {a.sections.map((sec) => (
                <section key={sec.heading} id={headingId(sec.heading)} className="scroll-mt-28">
                  <h2 className="font-display text-[28px] leading-tight text-[rgb(var(--navy))] sm:text-[32px]">
                    {sec.heading}
                  </h2>
                  {sec.body && (
                    <div className="mt-4 space-y-5">
                      {sec.body.map((para, i) => (
                        <p key={i} className="text-lg leading-relaxed text-[rgb(var(--ink))]/75">
                          {para}
                        </p>
                      ))}
                    </div>
                  )}
                  {sec.bullets && (
                    <ul className="mt-4 space-y-3">
                      {sec.bullets.map((b, i) => (
                        <li key={i} className="flex gap-3 text-lg leading-relaxed text-[rgb(var(--ink))]/75">
                          <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[rgb(var(--brass))]" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {sec.serviceLink && (
                    <p className="mt-5 text-lg leading-relaxed text-[rgb(var(--ink))]/75">
                      {sec.serviceLink.lead}{" "}
                      <Link href={sec.serviceLink.href} className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/40 decoration-2 underline-offset-4">
                        {sec.serviceLink.label}
                      </Link>.
                    </p>
                  )}
                </section>
              ))}
            </div>
          </>
        )}

        {testimonials.length > 0 && (
          <section className="mt-12 border-t border-[rgb(var(--line))] pt-8">
            <h2 className="font-display text-xl uppercase tracking-[0.25em] text-[rgb(var(--brass))] sm:text-[22.5px]">
              What Clients Say
            </h2>
            <div className="mt-8 space-y-12">
              {testimonials.map((t) => (
                <TestimonialQuote key={t.id} t={t} compact />
              ))}
            </div>
          </section>
        )}

        {a.faqs && a.faqs.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-[28px] leading-tight text-[rgb(var(--navy))] sm:text-[32px]">
              Questions people also ask
            </h2>
            <dl className="mt-6 space-y-8">
              {a.faqs.map((faq) => (
                <div key={faq.question}>
                  <dt className="font-display text-2xl text-[rgb(var(--navy))]">{faq.question}</dt>
                  <dd className="mt-3 text-lg leading-relaxed text-[rgb(var(--ink))]/75">{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {a.related.length > 0 && (
          <div className="mt-12 rounded-2xl border border-[rgb(var(--line))] bg-white p-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">
              Related
            </p>
            <ul className="mt-3 space-y-2">
              {a.related.map((r) => (
                <li key={r.href}>
                  <Link
                    href={r.href}
                    className="text-[17px] font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/40 decoration-2 underline-offset-4 hover:decoration-[rgb(var(--brass))]"
                  >
                    {r.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        {more.length > 0 && (
          <div className="mt-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">
              More on {a.pillar}
            </p>
            <ul className="mt-3 space-y-2">
              {more.map((m) => (
                <li key={m.slug}>
                  <Link
                    href={`/answers/${m.slug}`}
                    className="text-[17px] text-[rgb(var(--navy))]/80 underline decoration-[rgb(var(--brass))]/30 decoration-2 underline-offset-4 hover:text-[rgb(var(--navy))] hover:decoration-[rgb(var(--brass))]"
                  >
                    {m.question}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>

      <CtaBand />
    </>
  );
}
