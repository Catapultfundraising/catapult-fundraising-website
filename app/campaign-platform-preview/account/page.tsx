import type { Metadata } from "next";
import { CampaignAccountRecovery } from "@/components/campaign-account-recovery";
export const metadata: Metadata = { title: "Catapult Launch account help", robots: { index: false, follow: false }, referrer: "no-referrer" };
// The root layout treats this private route like Launch, so marketing scripts never see tokens.
export default function AccountHelpPage() {
  return <main className="mx-auto max-w-xl space-y-6 px-6 py-12"><h1 className="text-2xl font-semibold">Catapult Launch account help</h1>
    <CampaignAccountRecovery /><footer className="text-sm">Powered by Catapult Launch · <a href="https://catapultfr.com">catapultfr.com</a></footer></main>;
}
