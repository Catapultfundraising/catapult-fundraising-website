import type { Metadata } from "next";

export const SITE_URL = "https://www.catapultfr.com";
export const OG_IMAGE =
  "https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/e656b128-f2e0-427e-a4c2-07e58fa6812e.png";

/** Page-specific Open Graph and Twitter tags. PR #245 used this same shape. */
export function socialTags({
  title,
  description,
  path,
  type = "website",
}: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
}): Pick<Metadata, "openGraph" | "twitter"> {
  const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  return {
    openGraph: {
      type,
      title,
      description,
      url,
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: "Catapult Fundraising" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE],
    },
  };
}
