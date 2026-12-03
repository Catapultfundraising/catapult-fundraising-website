// Server-owned finite preview authority. No environment/caller flag activates operations.
import { AccessError, type CampaignRef, type Principal } from "./access-model";
export type OperationApproval = {
  purpose: "survey-test-send" | "checkout-test";
  actor: Principal; ref: CampaignRef;
  issuedAt: number; expiresAt: number;
  websiteRelease: string; backendRelease: string;
  websiteOrigin: string; backendOrigin: string;
};
export type OperationRuntime = { environment?: string; branch?: string; release?: string; origin?: string };
export function operationGate(a: OperationApproval | null, purpose: OperationApproval["purpose"], side: "website" | "backend",
  actor: Principal, ref: CampaignRef, runtime: OperationRuntime, now: number) {
  const denied = () => { throw new AccessError("unavailable", "This preview operation is disabled or its approved window has ended. Check the saved request; an earlier dispatch may be unconfirmed. Do not resend."); };
  if (!a || !actor || !ref || !a.actor || !a.ref || a.purpose !== purpose || !Number.isSafeInteger(a.issuedAt) || !Number.isSafeInteger(a.expiresAt) ||
    a.issuedAt <= 0 || a.expiresAt <= a.issuedAt || a.expiresAt - a.issuedAt > 10 * 60_000 ||
    !Number.isSafeInteger(now) || now < a.issuedAt || now >= a.expiresAt ||
    !/^[0-9a-f]{40}$/.test(a.websiteRelease) || !/^[0-9a-f]{40}$/.test(a.backendRelease) ||
    actor.email !== a.actor.email || actor.tenantId !== a.actor.tenantId ||
    ref.id !== a.ref.id || ref.tenantId !== a.ref.tenantId ||
    runtime.environment !== "preview" || runtime.branch !== (side === "website" ? "campaign-platform-slice" : "feat/campaign-platform-store") ||
    runtime.release !== (side === "website" ? a.websiteRelease : a.backendRelease) ||
    runtime.origin !== (side === "website" ? a.websiteOrigin : a.backendOrigin)) denied();
  for (const origin of [a!.websiteOrigin, a!.backendOrigin]) {
    try { const u = new URL(origin); if (u.origin !== origin || u.protocol !== "https:" || !u.hostname.endsWith(".vercel.app")) denied(); }
    catch { denied(); }
  }
}
