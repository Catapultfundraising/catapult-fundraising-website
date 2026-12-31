import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { comingNextGuide, guideHref, guideIsLive, nextGuide, publishedGuides, type Guide } from "@/lib/guides";

function NextGuideCard({
  guide,
  eyebrow,
}: {
  guide: Guide;
  eyebrow: string;
}) {
  const live = guideIsLive(guide);
  return (
    <aside className="rounded-2xl border border-[rgb(var(--line))] bg-white p-6 sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-wider text-[rgb(var(--brass))]">{eyebrow}</p>
      <h2 className="mt-3 font-display text-2xl text-[rgb(var(--navy))] sm:text-3xl">{guide.title}</h2>
      <p className="mt-3 text-lg leading-relaxed text-[rgb(var(--ink))]/70">{guide.tease}</p>
      <p className="mt-3 text-sm text-[rgb(var(--ink))]/60">
        Publishing <time dateTime={guide.date}>{guide.dateLabel}</time>
      </p>
      <p className="mt-4 text-lg leading-relaxed text-[rgb(var(--ink))]/70">
        Come back each month for the next Campaign Guide.
      </p>
      {live ? (
        <Link
          href={guideHref(guide.slug)}
          className="mt-5 inline-flex items-center gap-2 font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-8"
        >
          Read the guide
          <ArrowRight className="h-4 w-4" />
        </Link>
      ) : (
        <Link
          href="/guides"
          className="mt-5 inline-flex items-center gap-2 font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-8"
        >
          See Campaign Guides
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </aside>
  );
}

export function GuideNextMonth({ currentSlug }: { currentSlug: string }) {
  const guide = nextGuide(currentSlug);
  if (!guide) return null;
  return (
    <section className="mx-auto max-w-4xl px-6 pb-14 lg:px-10">
      <NextGuideCard guide={guide} eyebrow="Next month's guide" />
    </section>
  );
}

export function GuidesComingNext() {
  const guide = comingNextGuide();
  if (!guide) return null;
  return <NextGuideCard guide={guide} eyebrow="Coming next" />;
}

export function HomeGuidesComingNext() {
  const next = comingNextGuide();
  const latest = publishedGuides()[0];
  if (!next && !latest) return null;

  return (
    <section className="border-t border-[rgb(var(--line))] bg-[rgb(var(--paper))] py-14 lg:py-16">
      <div className="mx-auto max-w-5xl px-6 lg:px-10">
        <p className="font-display text-xl uppercase tracking-[0.25em] text-[rgb(var(--brass))] sm:text-[22.5px]">
          Campaign Guides
        </p>
        <h2 className="mt-4 font-display text-4xl tracking-tight text-[rgb(var(--navy))] sm:text-5xl">
          Campaign Guides: coming next
        </h2>
        {next ? (
          <div className="mt-8 rounded-2xl border border-[rgb(var(--line))] bg-white p-6 sm:p-8">
            <h3 className="font-display text-2xl text-[rgb(var(--navy))] sm:text-3xl">{next.title}</h3>
            <p className="mt-3 text-lg leading-relaxed text-[rgb(var(--ink))]/70">{next.tease}</p>
            <p className="mt-3 text-sm text-[rgb(var(--ink))]/60">
              Publishing <time dateTime={next.date}>{next.dateLabel}</time>
            </p>
          </div>
        ) : null}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:gap-6">
          {latest ? (
            <Link
              href={guideHref(latest.slug)}
              className="inline-flex items-center gap-2 font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-8"
            >
              Read the latest guide
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : null}
          <Link
            href="/guides"
            className="inline-flex items-center gap-2 font-semibold text-[rgb(var(--navy))] underline decoration-[rgb(var(--brass))]/60 underline-offset-8"
          >
            See all Campaign Guides
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
