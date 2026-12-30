// Approved quote recipient, not a client-supplied address or a service order.
import { serviceDigest, validServiceIntake, type ServiceIntake } from "./services-source";
export const SURVEY_QUOTE_RECIPIENT = "info@catapultfr.com";
export const SURVEY_QUOTE_SENDER = "Catapult Fundraising Website <website@catapultfr.com>";
export type SurveyEmail = {
  key: string; payloadDigest: string; preparedBy: string; preparedAt: number;
  status: "prepared" | "sending" | "unconfirmed" | "accepted";
  claimedAt: number | null; acceptedAt: number | null; providerId: string | null;
};
export type SurveyEmailDraft = { to: string; from: string; replyTo: string; subject: string; text: string; html: string };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
/** Explicit allowlist: no donor file, respondent identities, tallies, attachments or campaign notes. */
export function surveyEmailDraft(id: string, intake: ServiceIntake): SurveyEmailDraft {
  if (!/^[a-f0-9]{20}$/.test(id) || intake.kind !== "survey" || !validServiceIntake(intake)) throw Error("invalid-survey-email");
  const d = intake.details;
  const paragraphs = [
    "Please provide a quote for survey calling. This is a quote inquiry, not authorization to begin work.",
    `Launch request: ${id}`, `Campaign: ${intake.campaignName}`,
    `Campaign goal: ${intake.goal.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 })}`,
    `Purpose / decisions to inform:\n${d.purpose}`, `Audience and selection criteria:\n${d.audience}`,
    `Requested completed responses: ${d.targetResponses}`,
    `Scope contact: ${d.contactName}\n${d.contactEmail}`,
    `Timing / constraints / requested deliverables:\n${d.notes || "Not supplied"}`,
    "Saved questions:",
    ...intake.questions.map((q, i) => `${i + 1}. ${q.text}\n${q.options.length ? `${q.multi ? "Multiple selections" : "Single selection"}: ${q.options.join("; ")}` : "Open response"}`),
    "No donor file or individual responses are included. Please confirm scope, price and timing with the contact before any service begins.",
    "Powered by Catapult Launch · https://catapultfr.com",
  ];
  // Fixed ASCII subject: campaign/contact text cannot inject mail headers.
  return { to: SURVEY_QUOTE_RECIPIENT, from: SURVEY_QUOTE_SENDER, replyTo: d.contactEmail,
    subject: `Catapult Launch survey quote request ${id}`, text: paragraphs.join("\n\n"),
    html: paragraphs.map(p => `<p>${esc(p).replace(/\r?\n/g, "<br />")}</p>`).join("") };
}
export function surveyEmailIdentity(ref: { tenantId: string; id: string }, id: string, intake: ServiceIntake) {
  const draft = surveyEmailDraft(id, intake), payloadDigest = serviceDigest(draft);
  return { key: serviceDigest({ purpose: "launch-survey-quote-v1", ref, id, payloadDigest }), payloadDigest };
}
export function validSurveyEmail(v: unknown, ref: { tenantId: string; id: string }, id: string, intake: ServiceIntake): v is SurveyEmail {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const m = v as SurveyEmail, identity = surveyEmailIdentity(ref, id, intake);
  const time = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) > 0 && Number(n) <= 8640000000000000;
  return Object.keys(m).sort().join("|") === ["key","payloadDigest","preparedBy","preparedAt","status","claimedAt","acceptedAt","providerId"].sort().join("|") &&
    m.key === identity.key && m.payloadDigest === identity.payloadDigest && typeof m.preparedBy === "string" &&
    m.preparedBy.length > 0 && m.preparedBy.length <= 300 && !/[\u0000-\u001f\u007f]/.test(m.preparedBy) &&
    time(m.preparedAt) && ["prepared","sending","unconfirmed","accepted"].includes(m.status) &&
    (m.status === "prepared" ? m.claimedAt === null : time(m.claimedAt) && m.claimedAt >= m.preparedAt) &&
    (m.status === "accepted" ? time(m.acceptedAt) && m.acceptedAt >= m.claimedAt! &&
      typeof m.providerId === "string" && /^[A-Za-z0-9_-]{1,200}$/.test(m.providerId) : m.acceptedAt === null && m.providerId === null);
}
