/**
 * Scheduled publishing. A post goes live at 12:00 AM Pacific on its date.
 * January and February are Pacific Standard Time, so that instant is 08:00 UTC.
 * Pages that read this stay statically generated and revalidate hourly, so a
 * post appears after its time without a new deploy.
 */

export const PUBLISH_HOUR_UTC = 8;

export function postPublishInstant(date: string): Date {
  return new Date(`${date}T${String(PUBLISH_HOUR_UTC).padStart(2, "0")}:00:00.000Z`);
}

/**
 * Clock used by publish checks. Tests pass `now` directly.
 * POST_PUBLISH_NOW is a server-only override for local verification.
 * It is not a query parameter, and it is unset on Vercel.
 */
export function publishNow(now?: Date): Date {
  if (now) return now;
  const override = process.env.POST_PUBLISH_NOW;
  if (override) {
    const parsed = new Date(override);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export function isPostPublished(date: string, now?: Date): boolean {
  return publishNow(now).getTime() >= postPublishInstant(date).getTime();
}
