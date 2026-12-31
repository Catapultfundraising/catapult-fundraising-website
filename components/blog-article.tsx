import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MEETING_LINK } from "@/lib/constants";

const HERO_MASK = {
  WebkitMaskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
  maskImage: "radial-gradient(ellipse farthest-corner at center, black 70%, transparent 100%)",
  WebkitMaskSize: "100% 100%",
  maskSize: "100% 100%",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
} as const;

export function BlogArticleP({ children }: { children: ReactNode }) {
  return <p className="mt-4 text-lg leading-relaxed text-[rgb(var(--ink))]/70">{children}</p>;
}

export function BlogArticleQ({ children }: { children: ReactNode }) {
  return (
    <blockquote className="mt-4 border-l-4 border-[rgb(var(--brass))] pl-5 text-lg italic leading-relaxed text-[rgb(var(--ink))]/80">
      {children}
    </blockquote>
  );
}

export function BlogArticleH2({ children }: { children: ReactNode }) {
  return <h2 className="mt-12 font-display text-3xl text-[rgb(var(--navy))] sm:text-[34px]">{children}</h2>;
}

export function BlogArticleFigure({
  src,
  alt,
  width = 1200,
  height = 800,
}: {
  src: string;
  alt: string;
  width?: number;
  height?: number;
}) {
  return (
    <figure className="mb-5 mt-5 w-full shrink-0 sm:float-right sm:ml-8 sm:w-72 md:w-80">
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        className="h-auto w-full rounded-xl"
        sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw"
      />
    </figure>
  );
}

export function BlogArticleChecklist({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-lg leading-relaxed text-[rgb(var(--ink))]/70">
          <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[rgb(var(--brass))]" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function BlogArticleByline({
  date,
  dateLabel,
  readTime,
  authorLine = "BY ANTHONY R. ALONSO, CATAPULT FUNDRAISING",
  role = "President & CEO",
}: {
  date: string;
  dateLabel: string;
  readTime: string;
  authorLine?: string;
  role?: string;
}) {
  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">{authorLine}</p>
      {role ? <p className="mt-1 text-sm text-[rgb(var(--ink))]/70">{role}</p> : null}
      <p className="mt-2 text-sm text-[rgb(var(--ink))]/60">
        <time dateTime={date}>{dateLabel}</time> · {readTime}
      </p>
    </>
  );
}

export function BlogArticleHero({ src, alt }: { src: string; alt: string }) {
  return (
    <figure data-article-hero className="mb-6 mt-5 w-full shrink-0 sm:float-right sm:mb-4 sm:ml-8 sm:w-72 md:w-80">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl" style={HERO_MASK}>
        <Image
          src={src}
          alt={alt}
          fill
          priority
          className="object-cover"
          sizes="(min-width: 768px) 320px, (min-width: 640px) 288px, 100vw"
        />
      </div>
    </figure>
  );
}

export function BlogArticleInfographicCard({
  eyebrow,
  title,
  items,
}: {
  eyebrow: string;
  title: string;
  items: string[];
}) {
  return (
    <aside className="mb-5 mt-5 w-full shrink-0 rounded-2xl border border-[rgb(var(--line))] bg-white p-5 sm:float-right sm:ml-8 sm:w-72 md:w-80">
      <p className="text-xs font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">{eyebrow}</p>
      <p className="mt-2 font-display text-xl text-[rgb(var(--navy))]">{title}</p>
      <ol className="mt-4 space-y-2">
        {items.map((item, index) => (
          <li key={item} className="flex gap-3 text-sm leading-relaxed text-[rgb(var(--ink))]/75">
            <span className="font-semibold text-[rgb(var(--brass))]">{index + 1}</span>
            <span>{item}</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

export function BlogArticleClear() {
  return <div className="clear-both" />;
}

export function BlogArticleFaqs({
  heading,
  faqs,
}: {
  heading: string;
  faqs: { question: string; answer: string }[];
}) {
  return (
    <>
      <BlogArticleH2>{heading}</BlogArticleH2>
      <dl className="mt-6 space-y-8">
        {faqs.map((faq) => (
          <div key={faq.question}>
            <dt className="font-display text-2xl text-[rgb(var(--navy))]">{faq.question}</dt>
            <dd className="mt-3 text-lg leading-relaxed text-[rgb(var(--ink))]/70">{faq.answer}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function BlogArticleConversation({
  heading,
  body,
  meetingLabel = "Book a conversation with Anthony",
}: {
  heading: string;
  body: string;
  meetingLabel?: string;
}) {
  return (
    <aside aria-label="Work with Catapult" className="mt-10 border-t border-[rgb(var(--line))] pt-8">
      <h2 className="font-display text-2xl text-[rgb(var(--navy))]">{heading}</h2>
      <p className="mt-4 text-lg text-[rgb(var(--ink))]/70">{body}</p>
      <a
        className="mt-5 inline-flex rounded-full bg-[rgb(var(--brass))] px-6 py-3 font-semibold text-[rgb(var(--navy))]"
        href={MEETING_LINK}
      >
        {meetingLabel}
      </a>
      <p className="mt-5 text-lg">
        <Link href="/contact#contact-form" className="font-semibold text-[rgb(var(--navy))] underline underline-offset-4">
          Start a conversation
        </Link>
      </p>
    </aside>
  );
}

export function BlogArticleLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-4">
      {children}
    </Link>
  );
}
