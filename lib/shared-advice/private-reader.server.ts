import "server-only";
import type { KnowledgeReader } from "./approved-knowledge";

/** Read-only existing Blob/OIDC transport. Hosts select one exact audience prefix. */
export function createPrivateAdviceReader(prefix: "employee-advice/reviewed/v1/" | "launch-advice/reviewed/v1/"): KnowledgeReader {
  if (prefix !== "employee-advice/reviewed/v1/" && prefix !== "launch-advice/reviewed/v1/") throw new Error("Advice prefix denied");
  return async (path, maximumBytes) => {
  if (!path.startsWith(prefix) || !/^(?:active\.json|artifacts\/[a-f0-9]{64}\.json)$/.test(path.slice(prefix.length)) ||
      !Number.isSafeInteger(maximumBytes) || maximumBytes <= 0 || maximumBytes > 1_000_000)
    throw new Error("Advice path or limit denied");
  const { get } = await import("@vercel/blob");
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const result = await get(path, { access: "private", useCache: false, abortSignal: controller.signal });
    if (!result || result.statusCode !== 200 || !result.stream || result.blob.size > maximumBytes)
      throw new Error("Advice unavailable");
    const reader = result.stream.getReader(), chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const part = await reader.read(); if (part.done) break;
        size += part.value.length;
        if (size > maximumBytes) throw new Error("Advice limit");
        chunks.push(part.value);
      }
    } catch (e) { await reader.cancel().catch(() => {}); throw e; }
    finally { reader.releaseLock(); }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    return bytes;
  } finally { clearTimeout(timeout); }
  };
}
export const privateAdviceReader = createPrivateAdviceReader("employee-advice/reviewed/v1/");
