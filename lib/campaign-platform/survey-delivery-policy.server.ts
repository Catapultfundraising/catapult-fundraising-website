import "server-only";
import { serverOperationApproval } from "./operation-approval-package.server";
import type { OperationApproval } from "./operation-policy";
export type SurveyDeliveryApproval = OperationApproval & { purpose: "survey-test-send"; requestId: string; mailKey: string };
/** Missing, invalid, foreign-runtime or expired sealed server authority stays disabled. */
export function reviewedSurveyDeliveryApproval(): SurveyDeliveryApproval | null { return serverOperationApproval("survey-test-send", "website") as SurveyDeliveryApproval | null; }
