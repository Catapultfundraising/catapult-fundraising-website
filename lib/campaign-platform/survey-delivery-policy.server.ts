import "server-only";
import type { OperationApproval } from "./operation-policy";
export type SurveyDeliveryApproval = OperationApproval & { purpose: "survey-test-send"; requestId: string; mailKey: string };
/** Intentionally no installer, setting or enable switch. Runtime send permission is NOT established. */
export function reviewedSurveyDeliveryApproval(): SurveyDeliveryApproval | null { return null; }
