# Campaign Guides

Campaign Guides is the monthly series of long-form capital campaign guides. The index is `/guides`. Each guide uses the shared article template in `components/blog-article.tsx`.

The homepage shows the same coming-next guide, with a link to the newest published guide and to `/guides`. It never links to a gated guide.

Guides are company voice: what Catapult tells clients. Do not write them as “I” or as a personal piece from Anthony R. Alonso. The byline and author are Catapult Fundraising, with no person’s name or title. In JSON-LD, author and publisher are the Organization Catapult Fundraising. Blog posts may stay personal.

The current guides are:

- `/guides/capital-campaign-timeline` (live; `/blog/capital-campaign-timeline` permanently redirects here)
- `/guides/capital-campaign-case-for-support` (publishes January 13, 2027, at 12:00 AM Pacific)
- `/guides/capital-campaign-budget` (publishes February 10, 2027, at 12:00 AM Pacific)
- How to Build a Capital Campaign Gift Range Chart (upcoming, March 10, 2027; no page yet)

A guide stays unpublished until 08:00 UTC on its date. Before then its URL returns 404, and it is omitted from `/guides`, the sitemap, `llms.txt`, and related links. The old `/blog` URL for an unpublished guide also returns 404. After the date, the old URL redirects to `/guides` only once the guide is published. Affected routes revalidate hourly, so a guide appears without a new deploy.

## Add next month's guide

1. Add a folder at `app/guides/<slug>/page.tsx`. Copy a published guide and keep the shared template: one right-floated hero, byline, pull quote, infographic cards, FAQ, conversation aside, related reading, and `CtaBand`.
2. Put the hero photo at `public/blog/<slug>/hero.jpg` or `public/guides/<slug>/hero.jpg` (4:3, no named people, no client logos).
3. Register the guide in `lib/guides.ts` with slug, title, description, tease, date, date label, read time, image, and alt. Do not add it to `lib/posts.ts`. Guides are not blog posts. An upcoming guide with no page yet uses `upcoming: true` and is never linked.
4. Write the guide in company voice. Set the byline to Catapult Fundraising and leave the role line empty.
5. Add the route and date to `ROUTE_LAST_MODIFIED` in `app/sitemap.ts`.
6. Add a gated line in `app/llms.txt/route.ts` if the guide has a future date. A live guide can be listed directly.
7. Set `export const revalidate = 3600` on the guide page.
8. Add `BlogPosting`, `FAQPage`, and breadcrumb JSON-LD: Home, Campaign Guides, then the guide. Author and publisher are the Organization Catapult Fundraising.
9. If the guide replaces an old `/blog/<slug>` URL, add a redirect only after the guide is public. Never redirect an unpublished guide.
10. Link the guide from the matching service page with its slug in `RelatedReading`. `RelatedReading` resolves guide slugs to `/guides/<slug>`.
11. Place `GuideNextMonth` before the CTA band. The next guide’s title, tease, and date come from `lib/guides.ts`. Do not link an unpublished or upcoming guide.

Keep the feasibility-first sequence: the capital campaign feasibility study comes first. Campaign readiness work happens only after the study is delivered, and only if the study recommends it. The free Campaign Readiness Assessment is a self-check, not the readiness phase.

Keep the title tag at 60 characters or fewer and the meta description at 155 or fewer. Match Open Graph and Twitter descriptions to the meta description.
