import "server-only";
import { AccessError, type CampaignRef, type Principal } from "./access-model";
import { serverSubscriptionApproval, validSubscriptionApproval, runtimeMatches } from "./subscription-approval-package.server";
import type { Interval, SubscriptionSelection } from "./subscription-types";
export type SubscriptionApproval = {
  purpose:"subscription-test";actor:Principal;ref:CampaignRef;requestId:string;
  issuedAt:number;expiresAt:number;websiteRelease:string;backendRelease:string;websiteOrigin:string;backendOrigin:string;
  account:string;prices:{standardMonthly:string;hostedMonthly:string;standardPrepaid12:string;hostedPrepaid12:string};
  prepaidInterval:Interval|null;monthlyActivation:"settled-provider-invoice"|null;
  selection:SubscriptionSelection;commands:string[];events:string[];
};
export type SubscriptionRuntimeIdentity = {environment?:string;branch?:string;release?:string;origin?:string};
export function reviewedSubscriptionApproval():SubscriptionApproval|null{return serverSubscriptionApproval("website");}
export function subscriptionGate(a:SubscriptionApproval|null,side:"website"|"backend",actor:Principal,ref:CampaignRef,
  runtime:SubscriptionRuntimeIdentity,now:number){
  if(!validSubscriptionApproval(a)||!Number.isSafeInteger(now)||now<a.issuedAt||now>=a.expiresAt||
    !actor||!ref||actor.email!==a.actor.email||actor.tenantId!==a.actor.tenantId||ref.id!==a.ref.id||ref.tenantId!==a.ref.tenantId||
    !runtimeMatches(a,side,runtime))throw new AccessError("unavailable","Subscription TEST operation is unavailable. Preserve any earlier claim for reconciliation; do not repeat a payment.");
}
export function subscriptionCommandGate(a:SubscriptionApproval|null,c:unknown){
  const command=c as {op?:unknown;id?:unknown;selection?:{plan?:unknown;cadence?:unknown}};
  if(!validSubscriptionApproval(a)||!command||typeof command.op!=="string"||!a.commands.includes(command.op)||
    command.op!=="history"&&command.id!==a.requestId||
    command.op==="create"&&(!command.selection||Object.keys(command.selection).sort().join("|")!=="cadence|plan"||
      command.selection.plan!==a.selection.plan||command.selection.cadence!==a.selection.cadence))
    throw new AccessError("denied","This exact subscription command or offer is not approved.");
}
