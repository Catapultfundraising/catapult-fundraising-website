import { AccessError, validCampaignId, type CampaignRef } from "./access-model";
import type { CampaignStore, Session } from "./store";
import { withInfo } from "./campaign-info";
import { DraftGenerationError, draftPrompt, narrativeFacts, narrativeSource, parseNarrative, type DraftKind, type NarrativeDraft } from "./narrative";

export type DraftRequest = { campaignId?: unknown; ownerTenant?: unknown; kind?: unknown; source?: unknown };
export async function createNarrativeDraft(store: CampaignStore, actor: Session, body: DraftRequest, complete: (system: string, actor: Session, ref: CampaignRef, factIds: string[]) => Promise<string | null>): Promise<NarrativeDraft> {
  if (!validCampaignId(body.campaignId) || !["case", "website"].includes(String(body.kind)) || typeof body.source !== "string" || body.source.length > 23000 || (body.ownerTenant !== undefined && (typeof body.ownerTenant !== "string" || body.ownerTenant.length > 160))) throw new AccessError("invalid", "Invalid draft request.");
  const kind = body.kind as DraftKind;
  const ref = { id: body.campaignId, tenantId: typeof body.ownerTenant === "string" ? body.ownerTenant : actor.tenantId };
  const read = async () => {
    await store.access(actor,{op:"check",ref,operation:"service"});
    const campaign = await store.getCampaign(actor, ref.id, ref.tenantId);
    if (!campaign || !campaign.access || !["administrator", "staff"].includes(campaign.access.role)) throw new AccessError("denied", "Only campaign administrators and staff can generate drafts.");
    const info = withInfo(campaign.info);
    if (narrativeSource(info, campaign.goal, kind) !== body.source) throw new AccessError("conflict", "Campaign facts changed or are not saved yet. Wait for Saved, then generate again.");
    return { info, goal: campaign.goal };
  };
  const campaign = await read();
  const facts = narrativeFacts(campaign.info, campaign.goal, kind);
  if (facts.length < 3 || !facts.some(f => f.id === "need" || f.id === "project")) throw new AccessError("invalid", "Add your campaign description and need before generating a draft.");
  let raw: string | null;
  try { raw = await complete(draftPrompt(facts, kind), actor, ref, facts.map(f => f.id)); }
  catch { throw new DraftGenerationError("provider_transport", "AI transport is unavailable."); }
  // Re-check permission AND current approved facts after AI. Downgrade/revoke/edit invalidates the result.
  await read();
  if (!raw) throw new DraftGenerationError("provider_unavailable", "AI drafting is unavailable. Your existing draft has not changed. Please try again.");
  const document = parseNarrative(raw, facts);
  return { document, source: body.source, generatedAt: new Date().toISOString() };
}
