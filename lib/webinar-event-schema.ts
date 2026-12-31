import { OG_IMAGE, SITE_URL } from "@/lib/seo";
import { WEBINAR_2027_CFRE } from "@/lib/webinar-cfre-2027";
import { WEBINARS_2027, type Webinar2027 } from "@/lib/webinar-series-2027";

const ORGANIZER = {
  "@type": "Organization",
  name: "Catapult Fundraising",
  url: SITE_URL,
};

function eventStatus(session: Webinar2027, now: Date): string {
  const end = Date.parse(session.end);
  if (Number.isNaN(end)) return "https://schema.org/EventScheduled";
  if (now.getTime() > end) return "https://schema.org/EventCompleted";
  return "https://schema.org/EventScheduled";
}

export function webinarEventJsonLd(session: Webinar2027, now = new Date()) {
  const pageUrl = `${SITE_URL}/webinars#${session.slug}`;
  const description = `${session.description} CFRE credit approved, 1 point. ${WEBINAR_2027_CFRE.statement}`;
  return {
    "@type": "Event",
    name: session.title,
    description,
    startDate: session.start,
    endDate: session.end,
    eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
    eventStatus: eventStatus(session, now),
    image: [OG_IMAGE],
    url: pageUrl,
    isAccessibleForFree: true,
    inLanguage: "en-US",
    location: {
      "@type": "VirtualLocation",
      url: session.registration_url ?? `${SITE_URL}/webinars`,
    },
    organizer: ORGANIZER,
    performer: {
      "@type": "Person",
      name: session.presenter_name,
    },
    offers: {
      "@type": "Offer",
      price: 0,
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url: session.registration_url ?? `${SITE_URL}/webinars`,
      validFrom: "2026-12-21",
    },
  };
}

export function webinarSeriesJsonLd(now = new Date()) {
  return {
    "@context": "https://schema.org",
    "@graph": WEBINARS_2027.map((session) => webinarEventJsonLd(session, now)),
  };
}
