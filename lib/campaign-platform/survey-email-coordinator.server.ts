import "server-only";
import { AccessError, type CampaignRef, type Principal } from "./access-model";
import { CampaignServices } from "./services-model";
import { SURVEY_QUOTE_RECIPIENT, SURVEY_QUOTE_SENDER, type SurveyEmailDraft } from "./survey-email";
export interface SurveyEmailTransport { sendOnce(key: string, draft: SurveyEmailDraft): Promise<{ providerId: string }>; }
export type SurveyEmailService = Pick<CampaignServices, "surveyEmailContext" | "claimSurveyEmail" | "finishSurveyEmail">;
/** Transport remains subject to the separately approved exact server authority. */
export class SurveyEmailCoordinator {
  constructor(private service: SurveyEmailService, private runtime: {
    enabled?: boolean; transport?: SurveyEmailTransport; currentSession?: () => Promise<Principal | null>; beforeWire?: () => void;
  } = {}) {}
  async dispatch(actor: Principal, ref: CampaignRef, id: string) {
    const { enabled, transport, currentSession } = this.runtime;
    if (!enabled || !transport || !currentSession) throw new AccessError("unavailable", "Survey email delivery is unavailable. Check the saved original request; an earlier dispatch may be unconfirmed. Do not resend.");
    const revalidate = async () => {
      const s = await currentSession();
      if (!s || s.tenantId !== actor.tenantId || s.email !== actor.email) throw new AccessError("denied", "Sign in again.");
      return this.service.surveyEmailContext(s, ref, id);
    };
    await revalidate();
    const claim = await this.service.claimSurveyEmail(actor, ref, id);
    // A failed or stale pre-wire check retains the claim. It must never become sendable again.
    const current = await revalidate();
    if (JSON.stringify(current) !== JSON.stringify(claim)) throw new AccessError("conflict", "Email claim changed. Reconcile the original request; do not resend.");
    let result: { providerId: string };
    try {
      this.runtime.beforeWire?.(); // Absolute approval window after awaited authoritative validation.
      result = await transport.sendOnce(claim.mail.key, claim.draft);
      if (!/^[A-Za-z0-9_-]{1,200}$/.test(result.providerId)) throw Error("invalid-mail-receipt");
    } catch {
      try { await revalidate(); await this.service.finishSurveyEmail(actor, ref, id, claim.mail.key, null); } catch { /* Retain durable sending claim. */ }
      throw new AccessError("unavailable", "Email outcome unconfirmed. Reconcile this request; do not resend.");
    }
    try {
      await revalidate();
      await this.service.finishSurveyEmail(actor, ref, id, claim.mail.key, result.providerId);
      await revalidate();
    } catch (error) {
      // Provider acceptance already happened. Expiry/denial must never imply no dispatch.
      throw new AccessError(error instanceof AccessError ? error.code : "unavailable",
        "The email provider returned acceptance, but the saved receipt could not be confirmed. Reconcile the original request; do not resend.");
    }
    return { status: "accepted", message: "Email provider accepted the quote inquiry. Inbox delivery, a quote and service work are not confirmed." };
  }
}
/** Existing website Resend sender pattern; no CRM, alternate recipients, fallback or retries. */
export class ResendSurveyEmailTransport implements SurveyEmailTransport {
  constructor(private apiKey: string, private wire: typeof fetch = fetch) {}
  async sendOnce(key: string, draft: SurveyEmailDraft) {
    if (!this.apiKey || !/^[a-f0-9]{64}$/.test(key) || draft.to !== SURVEY_QUOTE_RECIPIENT || draft.from !== SURVEY_QUOTE_SENDER ||
        !/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(draft.replyTo)) throw Error("invalid-survey-mail");
    const r = await this.wire("https://api.resend.com/emails", { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `launch-survey-${key}` },
      body: JSON.stringify({ from: SURVEY_QUOTE_SENDER, to: [SURVEY_QUOTE_RECIPIENT], reply_to: draft.replyTo,
        subject: draft.subject, text: draft.text, html: draft.html }) });
    if (!r.ok) throw Error("mail-unconfirmed");
    const body = await r.json();
    if (!body || typeof body.id !== "string" || !/^[A-Za-z0-9_-]{1,200}$/.test(body.id)) throw Error("mail-unconfirmed");
    return { providerId: body.id as string };
  }
}
