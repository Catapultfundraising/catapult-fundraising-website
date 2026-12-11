import Image from "next/image";
import Link from "next/link";
import { PageHero } from "@/components/page-hero";
import { ShareButtons } from "@/components/share-buttons";
import { CtaBand } from "@/components/cta-band";
import article from "./article.json";

const SLUG = "christmas-tamale-fundraising-lessons";
const SITE = "https://www.catapultfr.com";
const IMG = `/blog/${SLUG}`;
const DESCRIPTION = "Jeff J. Grandy shares five fundraising lessons from his family's Christmas tamale tradition: patience, mission, teamwork, donor loyalty and a personal touch.";

export const metadata = {
  title: { absolute: "Christmas Tamale Fundraising Lessons | Catapult Fundraising" },
  description: DESCRIPTION,
  alternates: { canonical: `/blog/${SLUG}` },
  openGraph: {
    type: "article", title: article.title, description: DESCRIPTION,
    url: `${SITE}/blog/${SLUG}`,
    images: [{ url: `${SITE}${IMG}/social-card.png`, width: 1200, height: 630,
      alt: "Lessons from a Christmas Tamale, by Jeff J. Grandy" }],
  },
};
const jsonLd = {
  "@context": "https://schema.org", "@type": "BlogPosting",
  headline: article.title, description: DESCRIPTION,
  datePublished: "2026-12-11", dateModified: "2026-12-11",
  image: `${SITE}${IMG}/hero-tamales.jpg`,
  author: { "@type": "Person", name: "Jeff J. Grandy",
    jobTitle: "Vice President of Client Development", url: `${SITE}/our-team`,
    worksFor: { "@id": `${SITE}/#organization` } },
  publisher: { "@type": "Organization", name: "Catapult Fundraising",
    logo: { "@type": "ImageObject", url: "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/3b507e74-308f-4ba5-aaac-554b31247f7e.png" } },
  mainEntityOfPage: `${SITE}/blog/${SLUG}`,
};
const FEATHER = {
  WebkitMaskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
  maskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
  WebkitMaskSize: "100% 100%", maskSize: "100% 100%",
  WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat",
} as const;
const graphics = [
  { file: "patience", alt: "Good things take time: soak, simmer, stay close." },
  { file: "mission", alt: "It's what's inside: mission, impact, connection." },
  { file: "team", alt: "Everyone has a role: open doors, prepare, say thanks." },
  { file: "return", alt: "Give them a reason: welcome, share stories, keep in touch." },
  { file: "personal", alt: "Better by hand: make the call, write the note, tell the story." },
];
export default function ChristmasTamalePost() {
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd)}} />
    <PageHero eyebrow="Holiday Insights" title={article.title}
      description="A little patience. A generous helping of gratitude. And, of course, a little love." />
    <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
      <ShareButtons url={`/blog/${SLUG}`} title={article.title} />
      <p className="mb-8 text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">{article.byline}</p>
      <div className="mb-6 w-full sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl" style={FEATHER}>
          <Image src={`${IMG}/hero-tamales.jpg`} alt="Golden tamales opened in their corn husks on a tray"
            fill priority className="object-cover" sizes="(min-width: 768px) 320px, 100vw" />
        </div>
      </div>
      {article.intro.map((p,i) => <p key={p} data-copy="paragraph" className={i === 0
        ? "mt-4 font-display text-2xl leading-relaxed text-[rgb(var(--navy))]"
        : "mt-4 text-lg leading-relaxed text-[rgb(var(--ink))]/70"}>{p}</p>)}
      <div className="clear-both" />
      {article.sections.map((section,i) => <section key={section.heading} className="clear-both flow-root pt-10">
        <h2 data-copy="heading" className="mb-5 font-display text-3xl text-[rgb(var(--navy))] sm:text-[34px]">{section.heading}</h2>
        {graphics[i] && <figure className="mb-6 w-full sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
          <Image src={`${IMG}/${graphics[i].file}.png`} alt={graphics[i].alt}
            width={1536} height={1024} sizes="(min-width: 768px) 320px, 100vw"
            className="h-auto w-full rounded-md" />
        </figure>}
        {section.paragraphs.map((p,j) => <p key={p} data-copy="paragraph" className={
          i===5 && j===2
          ? "mt-6 border-l-4 border-[rgb(var(--brass))] pl-6 font-display text-xl italic leading-relaxed text-[rgb(var(--navy))]"
          : "mt-4 text-lg leading-relaxed text-[rgb(var(--ink))]/70"}>{p}</p>)}
      </section>)}
      <p className="mt-8 text-lg"><Link href="/contact" className="font-semibold text-[rgb(var(--navy))] underline underline-offset-4">Let's talk about your 2027 fundraising plans.</Link></p>
      <div>
        <a className="mt-5 inline-flex rounded-full bg-[rgb(var(--brass))] px-6 py-3 font-semibold text-[rgb(var(--navy))]" href="https://go.catapultfr.com/meetings/jeff-grandy">Book a 30-minute call with Jeff</a>
        <p className="mt-3 text-sm text-[rgb(var(--ink))]/60">Select “30 mins” on Jeff’s calendar.</p>
      </div>
      <p className="mt-10 border-t border-[rgb(var(--line))] pt-4 text-xs leading-relaxed text-[rgb(var(--ink))]/60">
        Photo: <a className="underline" href="https://unsplash.com/photos/ikF0P2FJ78o" target="_blank" rel="noopener noreferrer">Krish Parmar / Unsplash</a>.
      </p>
    </article>
    <CtaBand />
  </>;
}
