import "server-only";
import { randomUUID } from "node:crypto";
import { catCodeFingerprint } from "./code-fingerprint";
import type { KnowledgeSelection } from "./approved-knowledge";

export type AdviceTrace = Pick<KnowledgeSelection, "state" | "revision" | "approvedCount"> & { used: number; ai: boolean };
/** Final-response correlation only: no questions, passages, source IDs or tenant IDs. */
export function recordAdviceSelection(audience: "employee-dashboards" | "catapult-launch", trace: AdviceTrace): string {
  const requestId = randomUUID();
  console.log(JSON.stringify({ catAdvice: { requestId, audience,
    state: trace.state, revision: trace.revision, eligible: trace.approvedCount,
    used: trace.used, ai: trace.ai, generalBackup: trace.ai && trace.used === 0,
    release: process.env.VERCEL_GIT_COMMIT_SHA ?? null, fingerprint: catCodeFingerprint() } }));
  return requestId;
}
