import "server-only";
import { createApprovedKnowledge, type KnowledgeReader, type KnowledgeSelection } from "./approved-knowledge";

/** Source-disabled until a separately approved reviewed manifest/namespace/release is installed.
 * Existing Blob OIDC is supported; no new credential, writer, account or admin route.
 * Do not replace this approval boundary with an automatic environment toggle.
 */
const APPROVED_KNOWLEDGE_RUNTIME = false;
const inactive = (): KnowledgeSelection => ({ state: "inactive", revision: null, passages: [], approvedCount: 0, recheck: async () => true });

export const privateKnowledgeReader: KnowledgeReader = async (path, maximumBytes) => {
  if (!/^launch-knowledge\/preview\/v1\/(?:active\.json|artifacts\/[a-f0-9]{64}\.json)$/.test(path)) throw new Error("Knowledge path denied");
  const { get } = await import("@vercel/blob");
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const result = await get(path, { access: "private", useCache: false, abortSignal: controller.signal });
    if (!result || result.statusCode !== 200 || !result.stream || result.blob.size > maximumBytes) throw new Error("Knowledge unavailable");
    const reader = result.stream.getReader(), chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) {
        const part = await reader.read(); if (part.done) break;
        size += part.value.length;
        if (size > maximumBytes) throw new Error("Knowledge limit");
        chunks.push(part.value);
      }
    } catch (e) { await reader.cancel().catch(() => {}); throw e; }
    finally { reader.releaseLock(); }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    return bytes;
  } finally { clearTimeout(timeout); }
};
let retrieve: ReturnType<typeof createApprovedKnowledge> | null = null;
export async function retrieveApprovedKnowledge(question: string): Promise<KnowledgeSelection> {
  if (!APPROVED_KNOWLEDGE_RUNTIME || process.env.VERCEL_ENV !== "preview" ||
      process.env.VERCEL_GIT_COMMIT_REF !== "campaign-platform-slice" ||
      !/^[a-f0-9]{40}$/.test(process.env.VERCEL_GIT_COMMIT_SHA ?? "") ||
      !(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN)) return inactive();
  retrieve ??= createApprovedKnowledge(privateKnowledgeReader, process.env.VERCEL_GIT_COMMIT_SHA!);
  return retrieve(question);
}
