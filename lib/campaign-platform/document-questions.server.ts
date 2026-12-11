import "server-only";
import type { CampaignStore, Session } from "./store";
import { AccessError, validCampaignId, type CampaignRef, type CampaignRole } from "./access-model";
import { complete } from "./ai-complete";
import { attachmentText, documentDigest, documentPassages, documentQuestionPrompt, parseDocumentQuestion, parseDocumentSelection } from "./document-questions";

type Store = Pick<CampaignStore, "getCampaign" | "access">;
type Completion = typeof complete;
export type DocumentQuestionResult = { answer: string; limited: boolean; recheck: () => Promise<boolean> };
const unavailable = "I could not confirm the saved file and your campaign access. Please try again.";

/** Called ONLY for explicit saved supporting-file questions, after normal HTTP
 * session, same-origin and bounded-body admission. No model-selected campaign.
 * Uses the existing read-assist wire and a strict exact-quote return validator,
 * not draft authority or claims about unsupported formats. */
export async function answerCampaignDocumentQuestion(
  store: Store, session: Session, campaignRef: CampaignRef, input: unknown,
  completion: Completion = complete,
): Promise<DocumentQuestionResult> {
  const request = parseDocumentQuestion(input);
  if (!request || !session || typeof session.email !== "string" || typeof session.tenantId !== "string" ||
      !campaignRef || typeof campaignRef.tenantId !== "string" || !/^[a-z0-9-]{2,64}$/.test(campaignRef.tenantId) ||
      !validCampaignId(campaignRef.id)) throw new AccessError("invalid", "Choose a saved campaign and ask a short question about its supporting file.");
  // Capture trusted scope before any await, never retain mutable caller objects.
  const actor = { email: session.email, tenantId: session.tenantId }, ref = { ...campaignRef };
  const deadline = Date.now() + 25_000;
  const check = async (): Promise<CampaignRole> => {
    const value = await store.access(actor, { op: "check", ref, operation: "service" }) as { role?: unknown } | null;
    if (Date.now() >= deadline || !value || !["administrator", "staff", "viewer"].includes(value.role as string)) throw new AccessError("denied", unavailable);
    return value.role as CampaignRole;
  };
  const role = await check();
  const read = async () => {
    const campaign = await store.getCampaign(actor, ref.id, ref.tenantId);
    if (!campaign || campaign.id !== ref.id) throw new AccessError("denied", unavailable);
    const files = campaign.info?.setup?.attachments ?? [];
    if (!Array.isArray(files) || files.length > 30 || files.some(f => !f || typeof f.id !== "string") ||
        new Set(files.map(f => f.id)).size !== files.length) throw new AccessError("unavailable", unavailable);
    const serialized = JSON.stringify(files);
    if (serialized.length > 3_500_000) throw new AccessError("unavailable", unavailable);
    return { files: JSON.parse(serialized) as typeof files, version: documentDigest(serialized) };
  };
  const baseline = await read();
  if (await check() !== role) throw new AccessError("denied", unavailable);
  const recheck = async () => {
    try {
      if (Date.now() >= deadline || await check() !== role) return false;
      const fresh = await read();
      return fresh.version === baseline.version && await check() === role;
    } catch { return false; }
  };
  const result = (answer: string, limited = true): DocumentQuestionResult => ({ answer, limited, recheck });
  if (!baseline.files.length) return result("There are no saved supporting files in this campaign yet.");
  const named = request.attachmentName === undefined ? [] : baseline.files.filter(f => f.name === request.attachmentName);
  if (request.attachmentName !== undefined && named.length > 1) return result("More than one saved file has that exact name. Give the files distinct names before asking about one version.");
  if (!request.attachmentId && request.attachmentName === undefined && baseline.files.length !== 1) return result('Please include the exact saved filename in quotes, for example: What does our file "Case.txt" say about the timeline? I will not choose between different files or versions for you.');
  const file = request.attachmentId ? baseline.files.find(f => f.id === request.attachmentId) : request.attachmentName !== undefined ? named[0] : baseline.files[0];
  if (!file) return result("That supporting file is not saved in this campaign. Choose a file from this campaign.");
  let text: string;
  try { text = attachmentText(file); }
  catch {
    return result("I can currently read saved UTF-8 .txt and .md supporting files up to 64 KB. I cannot read PDF pages, scans, pictures, Office files or tables yet. Save a text copy of the relevant wording to ask about it.");
  }
  // Scope refusals do not become generic guidance or a different document query.
  if (/\b(?:other|another|all)\s+campaigns?\b|\b(?:https?:\/\/|www\.)|\b(?:send|publish|charge|browse|fetch|draft|write)\b/i.test(request.question)) {
    return result("I can answer questions about this campaign's saved text file, but cannot write a draft, take actions or look elsewhere in this request.");
  }
  const passages = documentPassages(text, request.question);
  if (!passages.length) return result("I could not find a readable passage matching that question. Try the wording used in the file. This does not mean the information is absent.");
  if (!await recheck()) throw new AccessError("conflict", unavailable);
  let raw: string | null = null;
  try {
    // Ordinary read-assist preserves viewer access. Never misuse purpose:draft,
    // which has a distinct staff-only backend policy. Strict post-validation
    // accepts one exact quoted passage only, even without provider JSON mode.
    raw = await completion(documentQuestionPrompt(passages), [{ role: "user", content: request.question }], actor, ref, 700);
  } catch { /* Never expose provider errors or substitute generic knowledge. */ }
  if (!await recheck()) throw new AccessError("conflict", unavailable);
  const selected = parseDocumentSelection(raw, passages);
  if (!selected || !selected.length) return result("I could not find a reliable answer in the readable text. Try a more specific question about the file.");
  // Explicitly frame untrusted exact wording as a quote, not CAT instructions.
  return result("The matching text says:\n\n" + selected.map(p => `“${p}”`).join("\n\n") +
    "\n\nThese are selected passages, not a complete summary or a check of current campaign figures.", false);
}
