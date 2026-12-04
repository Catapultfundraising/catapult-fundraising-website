import "server-only";
import { serverOperationApproval } from "./operation-approval-package.server";
import type { OperationApproval } from "./operation-policy";
export type CheckoutApproval = OperationApproval & {
  purpose: "checkout-test";
  account: string; setupPrice: string; remoteTrainingPrice: string; requestId: string;
};
/** No live fallback, catalog creation, caller authority or recurring commerce. */
export function reviewedCheckoutApproval(): CheckoutApproval | null { return serverOperationApproval("checkout-test", "website") as CheckoutApproval | null; }
