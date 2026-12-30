import "server-only";
import { createApprovedKnowledge, type KnowledgeSelection } from "./approved-knowledge";
import { createPrivateAdviceReader } from "../shared-advice/private-reader.server";

// Approved first library only. No withdrawn preview-pilot namespace or inherited authority.
const APPROVED_KNOWLEDGE_RUNTIME = true;
const inactive = (): KnowledgeSelection => ({ state: "inactive", revision: null, passages: [], approvedCount: 0, recheck: async () => true });
export const privateKnowledgeReader = createPrivateAdviceReader("launch-advice/reviewed/v1/");
let retrieve: ReturnType<typeof createApprovedKnowledge> | null = null;
export async function retrieveApprovedKnowledge(question: string): Promise<KnowledgeSelection> {
  if (!APPROVED_KNOWLEDGE_RUNTIME ||
      !/^[a-f0-9]{40}$/.test(process.env.VERCEL_GIT_COMMIT_SHA ?? "") ||
      !(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN)) return inactive();
  retrieve ??= createApprovedKnowledge(privateKnowledgeReader, process.env.VERCEL_GIT_COMMIT_SHA!);
  return retrieve(question);
}
