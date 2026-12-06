import "server-only";
import { AccessError, type CampaignRef, type Principal } from "./access-model";
import { exactKeys, hexId, positiveEpoch, providerId, validPrepaidInterval, type Interval } from "./subscription-types";
export type SubscriptionApproval = {
  purpose: "subscription-test"; actor: Principal; ref: CampaignRef; requestId: string;
  issuedAt: number; expiresAt: number; websiteRelease: string; backendRelease: string;
  websiteOrigin: string; backendOrigin: string; account: string;
  prices: { standardMonthly: string; hostedMonthly: string; standardPrepaid12: string; hostedPrepaid12: string };
  // Supplied by a separately reviewed operation, never inferred from payment time.
  prepaidInterval: Interval | null;
  monthlyActivation: "settled-provider-invoice" | null;
};
// Deliberately no environment reader/installer. Setup-only packages cannot activate this lane.
export function reviewedSubscriptionApproval(): SubscriptionApproval | null { return null; }
export type SubscriptionRuntimeIdentity = { environment?: string; branch?: string; release?: string; origin?: string };
export function subscriptionGate(a: SubscriptionApproval | null, side: "website"|"backend", actor: Principal,
  ref: CampaignRef, runtime: SubscriptionRuntimeIdentity, now: number) {
  const deny = (): never => { throw new AccessError("unavailable","Subscription TEST operation is unavailable. Preserve any earlier claim for reconciliation; do not repeat a payment."); };
  if (!exactKeys(a, ["purpose","actor","ref","requestId","issuedAt","expiresAt","websiteRelease","backendRelease","websiteOrigin","backendOrigin","account","prices","prepaidInterval","monthlyActivation"]) ||
    a.purpose !== "subscription-test" || !exactKeys(a.actor,["email","tenantId"]) || !exactKeys(a.ref,["tenantId","id"]) ||
    typeof a.actor.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.actor.email) || a.actor.email.length>254 ||
    typeof a.actor.tenantId !== "string" || typeof a.ref.tenantId !== "string" || typeof a.ref.id !== "string" ||
    !hexId(a.requestId) || !providerId(a.account,"acct") ||
    !positiveEpoch(a.issuedAt) || !positiveEpoch(a.expiresAt) || a.expiresAt <= a.issuedAt || a.expiresAt-a.issuedAt > 600000 ||
    !positiveEpoch(now) || now < a.issuedAt || now >= a.expiresAt ||
    a.prepaidInterval !== null && !validPrepaidInterval(a.prepaidInterval) ||
    a.monthlyActivation !== null && a.monthlyActivation !== "settled-provider-invoice" ||
    !exactKeys(a.prices,["standardMonthly","hostedMonthly","standardPrepaid12","hostedPrepaid12"]) ||
    !Object.values(a.prices).every(p => providerId(p,"price")) || new Set(Object.values(a.prices)).size !== 4 ||
    !actor || !ref || actor.email !== a.actor.email || actor.tenantId !== a.actor.tenantId || ref.id !== a.ref.id || ref.tenantId !== a.ref.tenantId ||
    runtime.environment !== "preview" || runtime.branch !== (side === "backend" ? "feat/campaign-platform-store" : "campaign-platform-slice") ||
    runtime.release !== a[side === "backend" ? "backendRelease" : "websiteRelease"] ||
    runtime.origin !== a[side === "backend" ? "backendOrigin" : "websiteOrigin"]) deny();
  for (const sha of [a!.websiteRelease,a!.backendRelease]) if (typeof sha !== "string" || !/^[a-f0-9]{40}$/.test(sha)) deny();
  for (const origin of [a!.websiteOrigin,a!.backendOrigin]) {
    try { const u = new URL(origin); if (typeof origin !== "string" || u.origin !== origin || u.protocol !== "https:" || !u.hostname.endsWith(".vercel.app")) deny(); }
    catch { deny(); }
  }
}
