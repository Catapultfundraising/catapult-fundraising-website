import "server-only";
import type { CampaignStore, Session } from "./store";
import type { AccountPurpose, IssuedAccountMail } from "./account-lifecycle";
import { AccessError, type CampaignRef, type CampaignRole } from "./access-model";
import { deliverAccountMail, resendAccountMail, type AccountMailPorts } from "./account-mail.server";
import { reviewedAccountMailApproval } from "./account-mail-policy";

export const accountMailEnabled = () => process.env.CP_ACCOUNT_SECURITY_ENABLED === "true" && reviewedAccountMailApproval("website") !== null;
const productionPorts = () => ({ approval: () => reviewedAccountMailApproval("website"), send: resendAccountMail });
export async function requestAccountMail(store: CampaignStore, email: string, purpose: AccountPurpose,
  ports: Omit<AccountMailPorts, "validate"> = productionPorts()) {
  const approval = ports.approval();
  if (!approval) throw new AccessError("unavailable", "Account email is not enabled yet.");
  // Ineligible, absent, already verified and throttled addresses all have the same public result.
  if (!approval.recipients.includes(email)) return { ok: true };
  const issued = await store.account({ op: "issue", email, purpose }) as IssuedAccountMail | null;
  if (!issued) return { ok: true };
  if (issued.email !== email || issued.purpose !== purpose) throw new AccessError("unavailable", "Account email could not be prepared.");
  await deliverAccountMail({ ...issued, to: email }, { ...ports, validate: async () => {
    // Challenge may have been consumed or superseded while awaiting the store. The backend
    // checks the exact issued hash without consuming it. Never dispatch stale challenge bytes.
    const result = await store.account({ op: "mailCheck", email, purpose, token: issued.token }) as { valid: boolean };
    if (!result.valid) throw new AccessError("conflict", "Account link changed before email acceptance.");
  } });
  return { ok: true };
}
export async function inviteAccountMail(store: CampaignStore, s: Session, ref: CampaignRef, email: string, role: CampaignRole,
  ports: Omit<AccountMailPorts, "validate"> = productionPorts()) {
  const a = ports.approval();
  if (!a || !a.recipients.includes(email)) throw new AccessError("unavailable", "Invitation email is not enabled for this recipient.");
  const verified = await store.account({ op: "validate", session: s }) as { valid: boolean };
  if (!verified.valid) throw new AccessError("denied", "Verify your account email before sending invitations.");
  const issued = await store.access(s, { op: "invite", ref, email, role }) as { token: string; expiresAt: number };
  const t = JSON.parse(Buffer.from(issued.token, "base64url").toString("utf8"));
  if (t.v !== 1 || t.tenantId !== ref.tenantId || t.id !== ref.id || typeof t.invitationId !== "string") throw new AccessError("unavailable", "Invitation could not be prepared.");
  const receipt = await deliverAccountMail({ to: email, purpose: "invite", token: issued.token, expiresAt: issued.expiresAt, mailId: t.invitationId },
    { ...ports, validate: async () => {
      const valid = await store.account({ op: "validate", session: s }) as { valid: boolean };
      if (!valid.valid) throw new AccessError("denied", "Sign in again.");
      // team rechecks the live administrator role, campaign and invitation after issue.
      const team = await store.access(s, { op: "team", ref }) as { invitations: { id: string; email: string; role: string; status: string; expiresAt: number }[] };
      if (!team.invitations.some(i => i.id === t.invitationId && i.email === email && i.role === role && i.status === "pending" && i.expiresAt === issued.expiresAt))
        throw new AccessError("conflict", "Invitation changed before email acceptance.");
    } });
  // The private token never goes to browser JSON or logs.
  return { ok: true, ...receipt };
}
