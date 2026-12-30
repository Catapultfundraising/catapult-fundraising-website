// Launch request envelope; dashboard CAT's bounds without employee selectors/tokens.
// Envelope shape only; authoritative campaign-ID/access validation stays server-side.
const validCampaignId = (s: unknown): s is string => typeof s === "string" && s.length > 0 && s.length <= 64 && s.trim() === s;
export type ChatMsg = { role: "user" | "assistant"; content: string };
export type AssistantRequest = { messages: ChatMsg[]; campaignId?: string; ownerTenant?: string; contextToken?: string; proposalToken?: string };
export const MAX_BODY_BYTES = 24_000;
export function cleanHistory(raw: unknown): ChatMsg[] | null {
  if (!Array.isArray(raw) || !raw.length || raw.length > 10) return null;
  const messages: ChatMsg[] = [];
  for (const m of raw) {
    if (!m || typeof m !== "object" || Array.isArray(m) || Object.keys(m).some(k => !["role", "content"].includes(k)) ||
        !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || !m.content.trim() || m.content.length > 2000) return null;
    messages.push({ role: m.role, content: m.content.trim() });
  }
  return messages[messages.length - 1].role === "user" ? messages : null;
}
export function parseAssistantRequest(raw: unknown): AssistantRequest | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const b = raw as Record<string, unknown>;
  if (Object.keys(b).some(k => !["messages", "campaignId", "ownerTenant", "contextToken", "proposalToken"].includes(k)) ||
      ["contextToken", "proposalToken"].some(k => b[k] !== undefined && (typeof b[k] !== "string" || !(b[k] as string).length || (b[k] as string).length > 6000)) ||
      b.campaignId !== undefined && !validCampaignId(b.campaignId) ||
      b.ownerTenant !== undefined && (b.campaignId === undefined || typeof b.ownerTenant !== "string" || !/^[a-z0-9-]{2,64}$/.test(b.ownerTenant))) return null;
  const messages = cleanHistory(b.messages);
  return messages ? { messages, ...(b.campaignId !== undefined ? { campaignId: b.campaignId as string } : {}), ...(b.ownerTenant !== undefined ? { ownerTenant: b.ownerTenant as string } : {}),
    ...(b.contextToken !== undefined ? {contextToken:b.contextToken as string} : {}), ...(b.proposalToken !== undefined ? {proposalToken:b.proposalToken as string} : {}) } : null;
}
/** Keep a contiguous suffix of whole messages. Never cut a question/qualifier.
 * An older long CAT response stays visible but does not enter new request history. */
export function packAssistantRequest(body: AssistantRequest): string | null {
  const messages: ChatMsg[] = [];
  for (const m of body.messages.slice(-10).reverse()) {
    if (!m.content.trim() || m.content.length > 2000) break;
    messages.unshift(m);
  }
  if (!cleanHistory(messages)) return null;
  for (;;) {
    const raw = JSON.stringify({ ...body, messages });
    if (new TextEncoder().encode(raw).length <= MAX_BODY_BYTES) return parseAssistantRequest(JSON.parse(raw)) ? raw : null;
    if (messages.length <= 1) return null;
    messages.shift();
  }
}
/** Content-Length is untrusted. Cancel as soon as streamed bytes exceed the cap. */
export async function boundedJson(req: Request): Promise<unknown> {
  if (!req.body) throw new Error("missing_body");
  const reader = req.body.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "", size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) { await reader.cancel(); throw new Error("body_limit"); }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally { reader.releaseLock(); }
}
