import { notFound, permanentRedirect } from "next/navigation";
import { isPostPublished } from "@/lib/post-publish";

const DATE = "2027-01-13";

export const revalidate = 3600;

export default function CaseForSupportBlogRedirect() {
  if (!isPostPublished(DATE)) notFound();
  permanentRedirect("/guides/capital-campaign-case-for-support");
}
