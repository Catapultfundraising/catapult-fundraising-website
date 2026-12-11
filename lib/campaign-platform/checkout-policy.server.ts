import "server-only";
import { serverOperationApproval } from "./operation-approval-package.server";
import { AccessError } from "./access-model";
import type { OperationApproval } from "./operation-policy";
export type CheckoutApproval = OperationApproval & {
  purpose: "checkout-test";
  account: string; setupPrice: string; remoteTrainingPrice: string; requestId: string;
  commands: string[]; remoteTraining: false;
};
/** No live fallback, catalog creation, caller authority or recurring commerce. */
export function reviewedCheckoutApproval(): CheckoutApproval | null { return serverOperationApproval("checkout-test", "website") as CheckoutApproval | null; }

export function checkoutCommandGate(a:CheckoutApproval|null,c:unknown){
  const command=c as {op?:unknown;id?:unknown;remoteTraining?:unknown};
  if(!a||a.remoteTraining!==false||!Array.isArray(a.commands)||!a.commands.length||
    !a.commands.every(op=>typeof op==="string"&&["history","create","status","confirm"].includes(op))||
    !command||typeof command.op!=="string"||!a.commands.includes(command.op)||
    command.op!=="history"&&command.id!==a.requestId||
    command.op==="create"&&command.remoteTraining!==false)
    throw new AccessError("denied","This exact guided-setup command is not approved. Training is outside this TEST authority.");
}
