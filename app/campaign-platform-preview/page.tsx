import type { Metadata } from "next";
import { CampaignPlatformPreview } from "@/components/campaign-platform-preview";

// Internal preview. Signed-in campaign records are persisted; use fictional/sample data only.
export const metadata: Metadata = {
  title: { absolute: "Campaign Platform Preview (internal)" },
  robots: { index: false, follow: false },
};
export default function Page() { return <CampaignPlatformPreview allowRefresh={process.env.VERCEL_ENV !== "production"} />; }
