import { canonicalStoredHost, type HostingApproval, type HostingRuntime } from "./hosting-authority";
import { validCampaignId, type CampaignRef, type Principal } from "./access-model";
/** Independent, bounded administrator test scope. This grants no ownership,
 * publication eligibility, commercial entitlement or production authority. */
export type HostingAdminScope = {
  kind: "launch-hosting-admin-preview-v1"; actor: Principal; ref: CampaignRef; host: string;
  issuedAt: number; expiresAt: number; websiteRelease: string; backendRelease: string;
};
const exact = (o: object, keys: string[]) => Object.keys(o).sort().join("|") === keys.slice().sort().join("|");
export function hostingScopeMatchesApproval(s: HostingAdminScope, a: HostingApproval | null) {
  return !a || a.host === s.host && a.ref?.tenantId === s.ref.tenantId && a.ref?.id === s.ref.id &&
    a.websiteRelease === s.websiteRelease && a.backendRelease === s.backendRelease &&
    a.issuedAt >= s.issuedAt && a.expiresAt <= s.expiresAt;
}
export function hostingAdminScopeValid(s: HostingAdminScope | null, side: "website" | "backend", rt: HostingRuntime, now: number) {
  return !!s && exact(s, ["kind","actor","ref","host","issuedAt","expiresAt","websiteRelease","backendRelease"]) &&
    s.kind === "launch-hosting-admin-preview-v1" && !!s.actor && exact(s.actor, ["email","tenantId"]) &&
    typeof s.actor.email === "string" && s.actor.email.length <= 254 && s.actor.email === s.actor.email.trim().toLowerCase() &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.actor.email) && typeof s.actor.tenantId === "string" && /^[a-z0-9-]{2,64}$/.test(s.actor.tenantId) &&
    !!s.ref && exact(s.ref, ["tenantId","id"]) && typeof s.ref.tenantId === "string" && /^[a-z0-9-]{2,64}$/.test(s.ref.tenantId) &&
    validCampaignId(s.ref.id) && (canonicalStoredHost(s.host, "managed") || canonicalStoredHost(s.host, "client")) &&
    Number.isSafeInteger(s.issuedAt) && Number.isSafeInteger(s.expiresAt) && s.issuedAt > 0 && s.expiresAt <= 8640000000000000 &&
    s.expiresAt > s.issuedAt && s.expiresAt - s.issuedAt <= 1200000 &&
    Number.isSafeInteger(now) && now >= s.issuedAt && now < s.expiresAt &&
    typeof s.websiteRelease === "string" && /^[0-9a-f]{40}$/.test(s.websiteRelease) &&
    typeof s.backendRelease === "string" && /^[0-9a-f]{40}$/.test(s.backendRelease) &&
    rt.environment === "preview" && rt.branch === (side === "website" ? "campaign-platform-slice" : "feat/campaign-platform-store") &&
    rt.release === (side === "website" ? s.websiteRelease : s.backendRelease);
}
