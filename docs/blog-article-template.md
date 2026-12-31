# Blog article template

The reference layout is `/guides/capital-campaign-timeline`. New monthly campaign guides belong under `/guides` and should use the shared pieces in `components/blog-article.tsx` so the header, share row, byline, floated hero, body type, pull quotes, figures, related reading, conversation aside, and `CtaBand` stay consistent. See `docs/guides.md` for how to add the next guide. Blog articles stay under `/blog`.

## Visual rules

- One hero photo at the top of the article, right-floated on `sm` and up, with the soft oval mask used on the timeline post.
- In-body visuals are branded infographic cards or diagrams, not extra photos.
- Headings use Fraunces (`font-display`) in navy. Body copy is `text-lg` at 70% ink.
- Keep the feasibility-first sequence: the capital campaign feasibility study comes first. Campaign readiness work happens only after the study is delivered, and only if the study recommends it. The free Campaign Readiness Assessment is a self-check, not the readiness phase.
- Campaign Guides are company voice. The author is Catapult Fundraising. Blog posts may stay personal.

## Create a new post

1. Add a folder at `app/blog/<slug>/page.tsx`.
2. Put the hero photo at `public/blog/<slug>/hero.jpg` (4:3, no named people, no client logos).
3. Register the post at the top of `lib/posts.ts` with slug, title, description, date, read time, image, alt, pillars, and services.
4. Add a sitemap last-modified date in `app/sitemap.ts` if you keep a route-specific date.
5. Add an Insights line in `app/llms.txt/route.ts`.
6. Link the post from the matching service page, related answers, and at least one free tool where it helps.

## Page skeleton

```tsx
import { PageHero } from "@/components/page-hero";
import { CtaBand } from "@/components/cta-band";
import { ShareButtons } from "@/components/share-buttons";
import { RelatedReading } from "@/components/related-reading";
import {
  BlogArticleByline,
  BlogArticleClear,
  BlogArticleConversation,
  BlogArticleFaqs,
  BlogArticleFigure,
  BlogArticleH2,
  BlogArticleHero,
  BlogArticleInfographicCard,
  BlogArticleLink,
  BlogArticleP,
  BlogArticleQ,
} from "@/components/blog-article";

export default function NewGuide() {
  return (
    <>
      {/* BlogPosting + FAQPage JSON-LD */}
      <PageHero eyebrow="Insights" title={HEADLINE} description={SUBTITLE} />
      <article className="mx-auto max-w-4xl px-6 py-14 lg:px-10 lg:py-16">
        <ShareButtons url={`/blog/${SLUG}`} title={HEADLINE} />
        <BlogArticleByline date={DATE} dateLabel="January 13, 2027" readTime="9 min read" />
        <BlogArticleHero src={`/blog/${SLUG}/hero.jpg`} alt="..." />
        <BlogArticleP>Opening paragraphs wrap the floated hero.</BlogArticleP>
        <BlogArticleQ>A short pull quote.</BlogArticleQ>
        <BlogArticleClear />
        <BlogArticleH2>A section heading</BlogArticleH2>
        <BlogArticleInfographicCard eyebrow="Checklist" title="What belongs in the draft" items={["Need", "Solution", "Gift"]} />
        <BlogArticleP>
          Link out with <BlogArticleLink href="/services/feasibility-study">the feasibility study</BlogArticleLink>.
        </BlogArticleP>
        <BlogArticleClear />
        <BlogArticleFaqs heading="Questions" faqs={FAQS} />
        <BlogArticleConversation heading="Talk through the draft" body="..." />
      </article>
      <RelatedReading heading="Related reading" postSlugs={[...]} answerSlugs={[...]} />
      <CtaBand />
    </>
  );
}
```

`BlogArticleFigure` is the right-floated image figure used by the timeline post. Prefer `BlogArticleInfographicCard` for new in-body diagrams unless you have an approved branded graphic.

## Metadata

Keep the title tag at 60 characters or fewer and the meta description at 155 or fewer. Match Open Graph and Twitter tags to the same title and description. Include `BlogPosting` JSON-LD and `FAQPage` JSON-LD when the post has an FAQ.

## Dates

Campaign guides are registered in `lib/guides.ts`, not `lib/posts.ts`. A guide with a future date stays hidden until 12:00 AM Pacific on that date. See `docs/guides.md`.
