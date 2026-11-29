export type ChatMessage = { role: "user" | "assistant"; content: string };
export type AssistantRequest = { messages: ChatMessage[]; recordId?: number };
export const MAX_BODY_BYTES = 24_000;
export function parseAssistantRequest(raw: unknown): AssistantRequest | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const b = raw as Record<string, unknown>;
  if (Object.keys(b).some(k => !["messages", "recordId"].includes(k))) return null;
  if (b.recordId !== undefined && (typeof b.recordId !== "number" || !Number.isInteger(b.recordId) || b.recordId <= 0 || b.recordId > 2147483647)) return null;
  if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > 10) return null;
  const messages: ChatMessage[] = [];
  for (const m of b.messages) {
    if (!m || typeof m !== "object" || Array.isArray(m) || Object.keys(m).some(k => !["role", "content"].includes(k)) ||
      !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || !m.content.trim() || m.content.length > 2000) return null;
    messages.push({ role: m.role, content: m.content.trim() });
  }
  return messages[messages.length - 1].role === "user" ? { messages, recordId: b.recordId as number | undefined } : null;
}

/** No trust in Content-Length: enforce the byte bound while consuming the stream. */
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
