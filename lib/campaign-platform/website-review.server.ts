import "server-only";
import { withInfo, websiteHtml } from "./campaign-info";
import { ledgerTotals } from "./ledger";
import type { TenantRecord } from "./tenant";
import { WEBSITE_RENDERER, validWebsiteArtifact, websiteHash, websiteSourceDigest } from "./website-review";
import { AccessError } from "./access-model";
/** Called only with a server-loaded, authorized SAVED campaign, never browser HTML. */
export function renderSavedWebsite(campaign: TenantRecord) {
  const info = withInfo(campaign.info);
  if (!Number.isFinite(campaign.goal) || campaign.goal <= 0 || !Array.isArray(campaign.gifts) ||
    campaign.gifts.some(g => !["gift", "pledge"].includes(g.kind) || !Number.isFinite(g.amount) || g.amount < 0))
    throw new AccessError("invalid", "Review the saved campaign goal and ledger before creating a private website snapshot.");
  const { committed } = ledgerTotals(campaign.gifts);
  if (!Number.isFinite(committed)) throw new AccessError("invalid", "Saved campaign totals need review.");
  const html = websiteHtml(info, campaign.goal, committed, info.websiteSettings?.showThermometer ?? true);
  const artifact = { renderer: WEBSITE_RENDERER, html, sha256: websiteHash(html), bytes: Buffer.byteLength(html, "utf8") };
  if (!validWebsiteArtifact(artifact)) throw new AccessError("invalid", "Private website snapshot exceeds the technical safety limit. Existing history was retained.");
  return { sourceDigest: websiteSourceDigest(JSON.stringify(campaign)), artifact };
}
