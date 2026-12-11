import "server-only";
import { AccessError, type CampaignRef, type Principal } from "./access-model";
import { currentSession } from "./server";
import { SurveyEmailCoordinator, ResendSurveyEmailTransport, type SurveyEmailService } from "./survey-email-coordinator.server";
import { operationGate, type OperationRuntime } from "./operation-policy";
import { reviewedSurveyDeliveryApproval, type SurveyDeliveryApproval } from "./survey-delivery-policy.server";
export async function dispatchReviewedSurvey(actor: Principal, ref: CampaignRef, id: string, options: {
  approval?: () => SurveyDeliveryApproval | null; runtime?: () => OperationRuntime; now?: () => number;
  currentSession?: () => Promise<Principal | null>; wire?: typeof fetch; key?: () => string | undefined; storeSecret?: () => string | undefined;
} = {}) {
  const approval = options.approval ?? reviewedSurveyDeliveryApproval, source = approval(), a = source ? structuredClone(source) : null, now = options.now ?? Date.now;
  const runtime = options.runtime ?? (() => ({ environment: process.env.VERCEL_ENV, branch: process.env.VERCEL_GIT_COMMIT_REF,
    release: process.env.VERCEL_GIT_COMMIT_SHA, origin: process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined }));
  const gate = () => {
    operationGate(a, "survey-test-send", "website", actor, ref, runtime(), now());
    if (JSON.stringify(approval()) !== JSON.stringify(a) || id !== a!.requestId) throw new AccessError("denied", "The approved survey request changed.");
  };
  gate(); // No default credential or store read before fixed approval.
  const wire = options.wire ?? fetch;
  const call = async (op: "context" | "claim" | "finish", key?: string, providerId?: string | null) => {
    gate();
    const s = await (options.currentSession ?? currentSession)();
    gate();
    if (!s || s.email !== actor.email || s.tenantId !== actor.tenantId) throw new AccessError("denied", "Sign in again.");
    const secret = (options.storeSecret ?? (() => process.env.PORTAL_WRITE_SECRET))();
    if (!secret || secret.length < 24) throw new AccessError("unavailable", "Survey storage transport is unavailable.");
    const response = await wire(`${a!.backendOrigin}/api/campaign-platform`, { method: "POST", cache: "no-store", redirect: "error",
      signal: AbortSignal.timeout(10000), headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
      body: JSON.stringify({ action: "campaignSurveyDelivery", actor, command: { op, ref, id, ...(op === "finish" ? { key, providerId } : {}) } }) });
    gate();
    if (!response.ok) throw new AccessError(response.status === 403 ? "denied" : "unavailable", "Survey delivery state could not be confirmed. Do not resend.");
    const result = await response.json(); gate();
    if (op !== "finish" && result?.mail?.key !== a!.mailKey) throw new AccessError("conflict", "Approved survey message changed.");
    return result;
  };
  const service: SurveyEmailService = {
    surveyEmailContext: () => call("context"), claimSurveyEmail: () => call("claim"),
    finishSurveyEmail: (_s, _r, _id, key, providerId) => call("finish", key, providerId),
  };
  const apiKey = (options.key ?? (() => process.env.RESEND_API_KEY))();
  gate();
  if (!apiKey) throw new AccessError("unavailable", "The approved survey sender is unavailable. Check the saved original request; an earlier dispatch may be unconfirmed. Do not resend.");
  return new SurveyEmailCoordinator(service, { enabled: true, currentSession: options.currentSession ?? currentSession,
    beforeWire: gate, transport: new ResendSurveyEmailTransport(apiKey, wire) }).dispatch(actor, ref, id);
}
