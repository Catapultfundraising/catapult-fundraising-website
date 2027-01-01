/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Checkout-derived build constant, not deployment metadata or caller input.
  // next.config runs for direct `next build` too; no prebuild hook to forget.
  env: {
    CAT_CODE_FINGERPRINT: require("./scripts/cat-code-fingerprint.cjs").catCodeFingerprint(__dirname).fingerprint,
  },
  serverExternalPackages: ["@react-pdf/renderer"],
  // @react-pdf/renderer depends on pdfkit, which loads its built-in font
  // files (Helvetica.cjs, etc.) dynamically at runtime rather than via a
  // static import. Next.js's serverless build-tracing can miss these
  // non-JS asset files, causing "Cannot find module
  // .../pdfkit/js/standard-fonts/Helvetica.cjs" crashes in every PDF route
  // even though the code itself is unchanged. Explicitly including them
  // here guarantees they're bundled into every affected function.
  outputFileTracingIncludes: {
    "/api/*-data-v2": ["./node_modules/pdfkit/js/standard-fonts/**/*"],
    "/api/research-pdf": ["./node_modules/pdfkit/js/standard-fonts/**/*"],
    "/api/research-pdf-corporate": ["./node_modules/pdfkit/js/standard-fonts/**/*"],
    "/api/research-pdf-foundation": ["./node_modules/pdfkit/js/standard-fonts/**/*"],
    "/api/jag-summary-pdf": ["./node_modules/pdfkit/js/standard-fonts/**/*"],
    "/api/business-card-pdf": ["./node_modules/pdfkit/js/standard-fonts/**/*"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "galaxy-prod.tlcdn.com",
        pathname: "/gen/**",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/downloads/the-state-of-fundraising-in-nevada.pdf",
        destination:
          "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/6180041b-130d-4c81-8f29-e9ebafb3a202.pdf",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        // Host-based rather than VERCEL_ENV: production deployment aliases
        // are duplicates too. Do not block crawling in robots.txt, since
        // crawlers need to read this noindex header to remove indexed URLs.
        has: [{ type: "host", value: ".+\\.vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }],
      },
    ];
  },
  async redirects() {
    return [
      // Only the public duplicate production hostname redirects. Branch and
      // immutable deployment URLs must keep serving their own preview routes.
      {
        source: "/:path*",
        has: [{ type: "host", value: "catapult-fundraising-website\\.vercel\\.app" }],
        destination: "https://www.catapultfr.com/:path*",
        permanent: true,
      },
      {
        source: "/resources/cga-webinar",
        destination: "/blog/charitable-gift-annuities-loyal-donors",
        permanent: true,
      },
      {
        source: "/blog/capital-campaign-timeline",
        destination: "/guides/capital-campaign-timeline",
        permanent: true,
      },
      // Referral tracking link (code-only; key kept internally)
      {
        source: "/r/4827",
        destination: "/?utm_source=referral&utm_medium=social&utm_campaign=4827",
        permanent: false,
      },
      {
        source: "/services/annual-fund",
        destination: "/services/telefundraising",
        permanent: true,
      },
      {
        source: "/services/donor-engagement",
        destination: "/services/mid-level-donor-program",
        permanent: true,
      },
      {
        source: "/services/legacy-giving",
        destination: "/services/planned-giving",
        permanent: true,
      },
      {
        source: "/specialolympicsindiana",
        destination: "/insights/case-studies/af-connect-special-olympics-indiana",
        permanent: true,
      },
      {
        source: "/independentschoolcasestudy",
        destination: "/insights/case-studies/legacy-calls-hill-school",
        permanent: true,
      },
      {
        source: "/callcentermanager",
        destination: "/services/telefundraising",
        permanent: true,
      },
      {
        source: "/majordonorresearch",
        destination: "/services/capital-campaign",
        permanent: true,
      },
      {
        source: "/legacycall",
        destination: "/services/planned-giving",
        permanent: true,
      },
      {
        source: "/legacy-call",
        destination: "/services/planned-giving",
        permanent: true,
      },
      {
        source: "/capitalcampaignservices",
        destination: "/services/capital-campaign",
        permanent: true,
      },
      {
        source: "/annualfundconnect",
        destination: "/services/telefundraising",
        permanent: true,
      },
      {
        source: "/ourteam",
        destination: "/our-team",
        statusCode: 301,
      },
      {
        source: "/rfp",
        destination: "/contact",
        statusCode: 301,
      },
      {
        source: "/campaignreadiness",
        destination: "/resources/campaign-readiness-assessment",
        statusCode: 301,
      },
      {
        source: "/on-siteconsulting",
        destination: "/services/telefundraising",
        statusCode: 301,
      },
      {
        source: "/healthcarecasestudy",
        destination: "/insights/case-studies/legacy-call-new-jersey-hospital",
        statusCode: 301,
      },
      {
        source: "/highereducationcasestudy",
        destination: "/insights/case-studies/legacy-call-northeast-university",
        statusCode: 301,
      },
      {
        source: "/onlinefundraisingevents",
        destination: "/webinars",
        statusCode: 301,
      },
      {
        source: "/zoomforum",
        destination: "/webinars",
        statusCode: 301,
      },
      {
        source: "/subscribe",
        destination: "/contact",
        statusCode: 301,
      },
      {
        // Former client landing path. No dedicated case study is published,
        // so the closest current page is the results overview.
        source: "/jhacf",
        destination: "/results",
        statusCode: 301,
      },
      {
        source: "/events/YouAreInvited",
        destination: "/webinars",
        statusCode: 301,
      },
      {
        source: "/privacy-policy",
        destination: "/data-privacy",
        statusCode: 301,
      },
      {
        source: "/team",
        destination: "/our-team",
        permanent: true,
      },
      {
        source: "/capacitybuilding",
        destination: "/services/capital-campaign",
        permanent: true,
      },
      {
        source: "/donorengagement",
        destination: "/services/mid-level-donor-program",
        permanent: true,
      },
      {
        source: "/aboutus",
        destination: "/about",
        permanent: true,
      },
      {
        source: "/contactus",
        destination: "/contact",
        permanent: true,
      },
      {
        source: "/testimonials",
        destination: "/results",
        permanent: true,
      },
      {
        source: "/home",
        destination: "/",
        permanent: true,
      },
      {
        source: "/services",
        destination: "/services/capital-campaign",
        permanent: true,
      },
      {
        source: "/mission-and-vision",
        destination: "/",
        permanent: true,
      },
      {
        source: "/newsandevents",
        destination: "/insights",
        permanent: true,
      },
      {
        // Legacy Wix duplicate of the news page. Still ranking and still
        // earning clicks in Search Console (70 impressions, 2 clicks in the
        // 90 days to 2026-09-09) while returning a 404 on the current site,
        // so those clicks were landing on an error page.
        source: "/copy-of-news-and-events",
        destination: "/insights",
        permanent: true,
      },
      {
        source: "/case-studies",
        destination: "/insights/case-studies",
        permanent: true,
      },
      {
        source: "/contact-10",
        destination: "/contact",
        permanent: true,
      },
      {
        source: "/copy-of-services",
        destination: "/services/capital-campaign",
        permanent: true,
      },
      {
        source: "/campaignconnect",
        destination: "/services/capital-campaign",
        permanent: true,
      },
      {
        source: "/apply-for-job",
        destination: "/apply",
        permanent: true,
      },
      // NOTE: /resources used to 301 to /resources/associations (a noindex
      // internal reference list). It is now a real, indexable hub page listing
      // the free tools (app/resources/page.tsx), so the redirect is gone. Do
      // not re-add it: it would send an indexable hub's traffic to a noindex
      // page and break the tools' breadcrumb parent.
      {
        // Legacy Wix URL (no hyphens) for the same legacy-giving webinar
        // content, now covered by this blog post. Google Search Console
        // has this old URL queued as "Crawled - currently not indexed"
        // from the pre-migration site; redirecting it to the closest live
        // equivalent lets Google consolidate it instead of treating it as
        // a dead end.
        source: "/webinargrowingyourlegacysociety",
        destination: "/blog/growing-your-legacy-society-why-arent-we-asking",
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
