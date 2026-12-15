import "server-only";
import { createHash } from "node:crypto";
import type { AccountMailApproval } from "./account-mail-policy";
import { AccessError } from "./access-model";
export type AccountEnvelope = { to: string; purpose: "verify" | "reset" | "invite"; token: string; expiresAt: number; mailId: string };
export type AccountMailPorts = {
  approval: () => AccountMailApproval | null; now?: () => number;
  // Fresh authoritative scope validation immediately before provider dispatch.
  validate: () => Promise<void>;
  send: (body: { from: string; to: string[]; subject: string; text: string }, idempotencyKey: string) => Promise<void>;
};
export async function deliverAccountMail(mail: AccountEnvelope, ports: AccountMailPorts) {
  const now = ports.now ?? (() => Date.now()), initial = ports.approval();
  const gate = () => {
    const a = ports.approval();
    if (!initial || !a || JSON.stringify(a) !== JSON.stringify(initial) || now() < a.issuedAt || now() >= a.expiresAt ||
      now() >= mail.expiresAt || !a.recipients.includes(mail.to)) throw new AccessError("unavailable", "Account email is not enabled for this recipient or this window.");
    return a;
  };
  gate();
  await ports.validate();
  const a = gate();
  const path = mail.purpose === "invite" ? "/campaign-platform-preview#invite=" : `/campaign-platform-preview/account#${mail.purpose}=`;
  const link = `${a.origin}${path}${encodeURIComponent(mail.token)}`;
  const subject = mail.purpose === "verify" ? "Verify your Catapult Launch email" : mail.purpose === "reset" ? "Reset your Catapult Launch password" : "Your Catapult Launch campaign invitation";
  const text = mail.purpose === "invite"
    ? `You have been invited to a campaign in Catapult Launch. Sign in with ${mail.to} and accept your private invitation:`
    : mail.purpose === "verify" ? "Confirm that this email address belongs to you:" : "Choose a new password for your Catapult Launch account:";
  try {
    await ports.send({ from: "Catapult Launch <website@catapultfr.com>", to: [mail.to], subject,
      text: `${text}\n\n${link}\n\nThis private link expires ${new Date(mail.expiresAt).toISOString()} and works once. If you did not request it, ignore this email.\n\nPowered by Catapult Launch · catapultfr.com` },
      "launch-account-" + createHash("sha256").update(`${mail.purpose}/${mail.mailId}`).digest("hex"));
  } catch { throw new AccessError("unavailable", "Email acceptance could not be confirmed. Check your inbox before requesting another link."); }
  // Provider acceptance is not inbox delivery. Do not turn post-wire expiry into a resend instruction.
  return { accepted: true, delivery: "unconfirmed" as const };
}
export async function resendAccountMail(body: { from: string; to: string[]; subject: string; text: string }, key: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("Account mail is not configured");
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch("https://api.resend.com/emails", { method: "POST", signal: controller.signal,
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json", "idempotency-key": key }, body: JSON.stringify(body) });
    // Do not expose provider body, addresses, links or API details in an error.
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || typeof data.id !== "string" || !data.id) throw new Error("Unconfirmed provider acceptance");
  } finally { clearTimeout(timer); }
}
