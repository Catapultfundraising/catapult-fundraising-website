import "server-only";
import { employeeAdvicePolicy } from "./shared-advice";
import { catCodeFingerprint } from "../shared-advice/code-fingerprint";
import type { KnowledgeSelection } from "../shared-advice/approved-knowledge";
import { privateAdviceReader } from "../shared-advice/private-reader.server";

// Approved first-library release. Fresh audience/release-bound private authority
// is still required on every selection and before returning an advice answer.
const EMPLOYEE_SHARED_ADVICE_RUNTIME = true;
const inactive = (): KnowledgeSelection => ({
  state: "inactive", revision: null, passages: [], approvedCount: 0, recheck: async () => true,
});
let retrieve: ReturnType<typeof employeeAdvicePolicy.createApprovedKnowledge> | null = null;
export async function retrieveSharedAdvice(question: string): Promise<KnowledgeSelection> {
  const fingerprint = catCodeFingerprint();
  if (!EMPLOYEE_SHARED_ADVICE_RUNTIME || !fingerprint ||
      !/^[a-f0-9]{40}$/.test(process.env.VERCEL_GIT_COMMIT_SHA ?? "") ||
      !(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN)) return inactive();
  retrieve ??= employeeAdvicePolicy.createApprovedKnowledge(privateAdviceReader, process.env.VERCEL_GIT_COMMIT_SHA!, Date.now, fingerprint);
  return retrieve(question);
}
