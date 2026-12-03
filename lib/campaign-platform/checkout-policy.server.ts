import "server-only";
import type { OperationApproval } from "./operation-policy";
export type CheckoutApproval = OperationApproval & {
  purpose: "checkout-test";
  account: string; setupPrice: string; remoteTrainingPrice: string; requestId: string;
};
/** No runtime enable setting, unverified sandbox fallback, catalog creation or release installer. */
export function reviewedCheckoutApproval(): CheckoutApproval | null { return null; }
