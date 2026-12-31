import { notFound, permanentRedirect } from "next/navigation";
import { isPostPublished } from "@/lib/post-publish";

const DATE = "2027-02-10";

export const revalidate = 3600;

export default function CampaignBudgetBlogRedirect() {
  if (!isPostPublished(DATE)) notFound();
  permanentRedirect("/guides/capital-campaign-budget");
}
