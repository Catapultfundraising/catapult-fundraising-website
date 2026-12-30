// Server-owned service history in a reserved campaign sidecar. No provider, billing or dispatch side effects.
import { randomBytes } from "node:crypto";
import { AccessError, CampaignAccess, parseAccess, type AccessPort, type CampaignRef, type Principal } from "./access-model";
import { pirSource, surveySource, serviceDigest, serviceSourceCurrent, validServiceIntake, type ServiceIntake } from "./services-source";
import { surveyEmailDraft, surveyEmailIdentity, validSurveyEmail, type SurveyEmail } from "./survey-email";
import { validWebsiteReviews, validWebsiteArtifact, websiteSourceDigest, WEBSITE_HISTORY_MAX_BYTES, type WebsiteReviews, type WebsiteSnapshot } from "./website-review";
import { validAddressPreference, type WebsiteAddressRequest, type WebsiteRehearsal } from "./website-lifecycle";
import { validTestCheckouts, type TestCheckout } from "./checkout-types";
import { validSubscriptionHistory, type SubscriptionHistory } from "./subscription-types";
export type ServiceStatus = "prepared" | "quoted" | "authorized" | "sending" | "recovery-required" | "processing" | "in-review" | "delivered" | "cancelled";
export type ServiceBinding = { service: "prospect-intelligence" | "catapult-surveys"; organizationId: string; verifiedBy: string; verifiedAt: number; proofRef: string };
export type ServiceQuote = { id: string; catalogRevision: string; amountCents: number; credits: number | null; currency: "USD"; scopeDigest: string; expiresAt: number };
export type ServiceResult = { artifactRef: string; reviewedAt: number; reviewerRef: string; externalStatus: "delivered"; sha256: string; bytes: number;
  summary: string; survey: null | { completed: number; questions: { id: string; counts: { option: string; count: number }[] }[] } };
export type ServiceUpdate = { eventId: string; externalOrderId: string | null; scopeDigest: string; organizationId: string;
  status: "quoted" | "processing" | "in-review" | "delivered"; quote: ServiceQuote | null; result: ServiceResult | null };
export type ServiceRequest = {
  id: string; intake: ServiceIntake; sourceDigest: string; scopeDigest: string; createdAt: number; createdBy: string;
  status: ServiceStatus; binding: ServiceBinding | null; quote: ServiceQuote | null;
  approval: null | { by: string; at: number; quoteDigest: string; scopeDigest: string };
  dispatch: null | { by: string; at: number; key: string }; externalOrderId: string | null; eventIds: { id: string; digest: string }[];
  result: ServiceResult | null; cancelledBy: string | null;
  // Optional for byte-compatible legacy sidecars. Mail acceptance is not a quote or service result.
  surveyEmail?: SurveyEmail;
};
export type ServiceRegistry = { kind: "launch-services-v1"; version: 1; tenantId: string; campaignId: string; revision: number; requests: ServiceRequest[]; websiteReviews?: WebsiteReviews; testCheckouts?: TestCheckout[]; subscriptions?: SubscriptionHistory };
type Registry = ServiceRegistry;
export type ServicesCommand =
  | { op: "requestWebsiteAddress"; ref: CampaignRef; kind: WebsiteAddressRequest["kind"]; value: string; requestId: string; expectedRevision: number }
  | { op: "rehearseWebsitePublication"; ref: CampaignRef; id: string; sha256: string; sourceDigest: string; addressRequestId: string; requestId: string; expectedRevision: number; confirmed: boolean }
  | { op: "listWebsiteReviews"; ref: CampaignRef }
  // Server-rendered protected transport only. The browser facade never accepts artifact HTML.
  | { op: "reviewWebsiteSnapshot"; ref: CampaignRef; sourceDigest: string; artifact: Pick<WebsiteSnapshot, "renderer" | "html" | "sha256" | "bytes">; requestId: string; expectedRevision: number; confirmed: boolean }
  | { op: "withdrawWebsiteReview"; ref: CampaignRef; id: string; sha256: string; reason: string; expectedRevision: number }
  | { op: "list"; ref: CampaignRef }
  | { op: "preparePir"; ref: CampaignRef; cptid: number; details: import("./services-source").PirDetails }
  | { op: "prepareSurvey"; ref: CampaignRef; details: import("./services-source").SurveyDetails }
  | { op: "cancel"; ref: CampaignRef; id: string }
  | { op: "prepareSurveyEmail"; ref: CampaignRef; id: string; scopeDigest: string; confirmed: boolean }
  | { op: "authorize"; ref: CampaignRef; id: string; quoteDigest: string; scopeDigest: string; confirmed: boolean };
function fail(code: ConstructorParameters<typeof AccessError>[0], message: string): never { throw new AccessError(code, message); }
const exact = (v: object, keys: string[]) => Object.keys(v).sort().join("|") === keys.slice().sort().join("|");
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown, max = 300): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v);
const integer = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0;
const epoch = (v: unknown): v is number => integer(v) && v > 0 && v <= 8640000000000000;
const hex = (v: unknown, length = 64): v is string => typeof v === "string" && new RegExp(`^[a-f0-9]{${length}}$`).test(v);
export const servicesId = (id: string) => "cp-services-" + serviceDigest(id).slice(0, 48);
export function validBinding(v: unknown): v is ServiceBinding {
  return object(v) && exact(v, ["service", "organizationId", "verifiedBy", "verifiedAt", "proofRef"]) &&
    ["prospect-intelligence", "catapult-surveys"].includes(v.service as string) && text(v.organizationId) && text(v.verifiedBy) && epoch(v.verifiedAt) && text(v.proofRef);
}
export function validQuote(v: unknown): v is ServiceQuote {
  return object(v) && exact(v, ["id", "catalogRevision", "amountCents", "credits", "currency", "scopeDigest", "expiresAt"]) &&
    text(v.id) && text(v.catalogRevision) && integer(v.amountCents) && v.amountCents <= 100000000 &&
    (v.credits === null || integer(v.credits) && v.credits > 0 && v.credits <= 100000) && v.currency === "USD" && hex(v.scopeDigest) && epoch(v.expiresAt);
}
export function validResult(v: unknown, intake: ServiceIntake): v is ServiceResult {
  if (!object(v) || !exact(v, ["artifactRef", "reviewedAt", "reviewerRef", "externalStatus", "sha256", "bytes", "summary", "survey"]) ||
      !text(v.artifactRef) || !epoch(v.reviewedAt) || !text(v.reviewerRef) || v.externalStatus !== "delivered" || !hex(v.sha256) ||
      !integer(v.bytes) || v.bytes < 1 || v.bytes > 20000000 || typeof v.summary !== "string" || v.summary.length > 5000) return false;
  if (intake.kind === "pir") return v.survey === null;
  const survey = v.survey;
  if (!object(survey) || !exact(survey, ["completed", "questions"]) || !integer(survey.completed) || survey.completed > 100000 ||
      !Array.isArray(survey.questions) || survey.questions.length !== intake.questions.length) return false;
  const rows = survey.questions;
  return intake.questions.every((q, index) => {
    const row = rows[index];
    return object(row) && exact(row, ["id", "counts"]) && row.id === q.id && Array.isArray(row.counts) &&
      row.counts.length === q.options.length && row.counts.every((c, i) => object(c) && exact(c, ["option", "count"]) &&
        c.option === q.options[i] && integer(c.count) && c.count <= Number(survey.completed)) &&
      (q.multi || row.counts.reduce((sum: number, c: { count: number }) => sum + c.count, 0) <= Number(survey.completed));
  });
}
function parse(raw: string | null, ref: CampaignRef): Registry {
  if (raw === null) return { kind: "launch-services-v1", version: 1, tenantId: ref.tenantId, campaignId: ref.id, revision: 0, requests: [] };
  try {
    const r = JSON.parse(raw) as Registry;
    if (!r || !exact(r, ["kind", "version", "tenantId", "campaignId", "revision", "requests", ...(Object.prototype.hasOwnProperty.call(r, "websiteReviews") ? ["websiteReviews"] : []), ...(Object.prototype.hasOwnProperty.call(r, "testCheckouts") ? ["testCheckouts"] : []), ...(Object.prototype.hasOwnProperty.call(r, "subscriptions") ? ["subscriptions"] : [])]) || r.kind !== "launch-services-v1" || r.version !== 1 ||
        r.tenantId !== ref.tenantId || r.campaignId !== ref.id || !integer(r.revision) || !Array.isArray(r.requests) || r.requests.length > 5000) throw 0;
    if (r.websiteReviews !== undefined && !validWebsiteReviews(r.websiteReviews)) throw 0;
    if (r.testCheckouts !== undefined && !validTestCheckouts(r.testCheckouts)) throw 0;
    if (r.subscriptions !== undefined && !validSubscriptionHistory(r.subscriptions)) throw 0;
    const ids = new Set<string>();
    for (const q of r.requests) {
      if (!q || !exact(q, ["id", "intake", "sourceDigest", "scopeDigest", "createdAt", "createdBy", "status", "binding", "quote", "approval", "dispatch", "externalOrderId", "eventIds", "result", "cancelledBy", ...(Object.prototype.hasOwnProperty.call(q, "surveyEmail") ? ["surveyEmail"] : [])]) ||
          !hex(q.id, 20) || ids.has(q.id) || !hex(q.sourceDigest) || !hex(q.scopeDigest) || serviceDigest(q.intake) !== q.scopeDigest ||
          !epoch(q.createdAt) || !text(q.createdBy) || !["prepared", "quoted", "authorized", "sending", "recovery-required", "processing", "in-review", "delivered", "cancelled"].includes(q.status) ||
          !validServiceIntake(q.intake) ||
          q.binding !== null && !validBinding(q.binding) || q.quote !== null && (!validQuote(q.quote) || q.quote.scopeDigest !== q.scopeDigest) ||
          q.externalOrderId !== null && !text(q.externalOrderId) || !Array.isArray(q.eventIds) || q.eventIds.length > 1000 || new Set(q.eventIds.map(e => e.id)).size !== q.eventIds.length ||
          !q.eventIds.every(e => object(e) && exact(e, ["id", "digest"]) && hex(e.id) && hex(e.digest)) ||
          q.result !== null && !validResult(q.result, q.intake) || q.cancelledBy !== null && !text(q.cancelledBy)) throw 0;
      if (q.approval !== null && (!exact(q.approval, ["by", "at", "quoteDigest", "scopeDigest"]) || !text(q.approval.by) || !epoch(q.approval.at) || !q.quote ||
          q.approval.quoteDigest !== serviceDigest(q.quote) || q.approval.scopeDigest !== q.scopeDigest)) throw 0;
      if (q.dispatch !== null && (!exact(q.dispatch, ["by", "at", "key"]) || !text(q.dispatch.by) || !epoch(q.dispatch.at) || !hex(q.dispatch.key) || !q.approval || !q.binding)) throw 0;
      if (q.status === "prepared" && (q.quote || q.approval || q.dispatch || q.result || q.externalOrderId) ||
          q.status === "quoted" && (!q.binding || !q.quote || q.approval || q.dispatch) ||
          ["authorized", "sending", "recovery-required", "processing", "in-review", "delivered"].includes(q.status) && (!q.binding || !q.quote || !q.approval) ||
          ["sending", "recovery-required", "processing", "in-review", "delivered"].includes(q.status) && !q.dispatch ||
          ["processing", "in-review", "delivered"].includes(q.status) && !q.externalOrderId ||
          q.status === "delivered" && !q.result || q.status !== "delivered" && q.result !== null ||
          q.status === "cancelled" && !q.cancelledBy) throw 0;
      if (q.surveyEmail !== undefined && (q.intake.kind !== "survey" || !validSurveyEmail(q.surveyEmail, ref, q.id, q.intake))) throw 0;
      ids.add(q.id);
    }
    return r;
  } catch { return fail("unavailable", "Service history needs review. No request, charge or status was reset."); }
}
/** Shared strict reader for the source-only hosting projection; no new persistence or route. */
export const parseServiceRegistry = parse;
export class CampaignServices {
  constructor(private access: CampaignAccess, private port: AccessPort, private now = () => Date.now()) {}
  private async snapshot(s: Principal, ref: CampaignRef, mode: "read" | "edit" | "admin" = "read") {
    const x = await this.access.read(s, ref, mode), rawServices = await this.port.read({ tenantId: ref.tenantId, id: servicesId(ref.id) });
    if ((x.state?.services === true) !== (rawServices !== null)) fail("unavailable", "Service history anchor is missing or inconsistent. Nothing was reset.");
    return { ...x, rawServices, registry: parse(rawServices, ref) };
  }
  private async commit(x: Awaited<ReturnType<CampaignServices["snapshot"]>>, ref: CampaignRef) {
    x.registry.revision++; const next = JSON.stringify(x.registry); parse(next, ref);
    const nextAccess = x.rawServices === null ? JSON.stringify({
      ...(x.state ?? { kind: "launch-access-v1", version: 1, tenantId: ref.tenantId, campaignId: ref.id, members: [], invites: [] }),
      revision: (x.state?.revision ?? 0) + 1, services: true,
    }) : undefined;
    if (nextAccess) parseAccess(nextAccess, ref);
    await this.port.commit({ actor: x.actor, ref, expected: x.raw, expectedBody: x.body!,
      services: { expected: x.rawServices, next }, ...(nextAccess ? { next: nextAccess } : {}) });
  }
  private request(x: Awaited<ReturnType<CampaignServices["snapshot"]>>, id: unknown) {
    if (!hex(id, 20)) return fail("invalid", "Invalid service request.");
    return x.registry.requests.find(q => q.id === id) ?? fail("not-found", "Service request not found.");
  }
  private current(x: Awaited<ReturnType<CampaignServices["snapshot"]>>, q: ServiceRequest) {
    if (!serviceSourceCurrent(x.body!, q.intake, q.sourceDigest)) fail("conflict", "Saved identity, campaign goal or survey questions changed. Prepare a fresh intake; the original history was retained.");
  }
  async requestWebsiteAddress(s: Principal, c: Extract<ServicesCommand, { op: "requestWebsiteAddress" }>) {
    const x = await this.snapshot(s, c.ref, "admin");
    if (!validAddressPreference(c.kind, c.value) || !hex(c.requestId) || !integer(c.expectedRevision)) fail("invalid", "Supply a campaign name or a plain client-owned domain. No address has been reserved.");
    const reviews = x.registry.websiteReviews ?? { snapshots: [], withdrawals: [] }, addresses = reviews.addresses ?? [];
    const old = addresses.find(a => a.requestId === c.requestId);
    if (old) {
      if (old.kind !== c.kind || old.value !== c.value) fail("conflict", "Address request ID was reused with changed content.");
      return { id: old.id, existing: true, verification: "pending", reserved: false, privateOnly: true };
    }
    if (x.registry.revision !== c.expectedRevision) fail("conflict", "Private history changed. Reload before saving the address request.");
    if (addresses.length >= 1000) fail("unavailable", "Address history reached its technical safety limit. No history was removed.");
    const a: WebsiteAddressRequest = { id: randomBytes(10).toString("hex"), requestId: c.requestId, kind: c.kind, value: c.value, by: x.actor.email, at: this.now(), verification: "pending" };
    reviews.addresses = [...addresses, a]; x.registry.websiteReviews = reviews; await this.commit(x, c.ref);
    return { id: a.id, existing: false, verification: "pending", reserved: false, privateOnly: true };
  }
  async rehearseWebsitePublication(s: Principal, c: Extract<ServicesCommand, { op: "rehearseWebsitePublication" }>) {
    const x = await this.snapshot(s, c.ref, "admin"), reviews = x.registry.websiteReviews;
    if (c.confirmed !== true || !hex(c.id, 20) || !hex(c.sha256) || !hex(c.sourceDigest) || !hex(c.addressRequestId, 20) || !hex(c.requestId) || !integer(c.expectedRevision))
      fail("invalid", "Confirm an exact private publish rehearsal. Public publishing is disabled.");
    const q = reviews?.snapshots.find(q => q.id === c.id), address = reviews?.addresses?.find(a => a.id === c.addressRequestId);
    if (!q || !address) fail("not-found", "Exact review or address request not found in this campaign.");
    if (q.sha256 !== c.sha256 || q.sourceDigest !== c.sourceDigest || websiteSourceDigest(x.body!) !== q.sourceDigest || reviews!.withdrawals.some(w => w.id === q.id))
      fail("conflict", "Review is stale, withdrawn or changed. Review the saved page again; nothing was published.");
    const rehearsals = reviews!.rehearsals ?? [], old = rehearsals.find(r => r.requestId === c.requestId);
    if (old) {
      if (old.snapshotId !== q.id || old.sha256 !== c.sha256 || old.sourceDigest !== c.sourceDigest || old.addressRequestId !== address.id) fail("conflict", "Rehearsal request ID was reused with changed content.");
      return { id: old.id, existing: true, visibility: "private-only", publicUrl: null };
    }
    if (x.registry.revision !== c.expectedRevision) fail("conflict", "Private history changed. Reload and confirm the rehearsal again.");
    if (rehearsals.length >= 1000) fail("unavailable", "Rehearsal history reached its technical safety limit. No history was removed.");
    const a: WebsiteRehearsal = { id: randomBytes(10).toString("hex"), requestId: c.requestId, snapshotId: q.id, sha256: q.sha256, sourceDigest: q.sourceDigest, addressRequestId: address.id, by: x.actor.email, at: this.now(), visibility: "private-only" };
    reviews!.rehearsals = [...rehearsals, a]; await this.commit(x, c.ref);
    return { id: a.id, existing: false, visibility: "private-only", publicUrl: null };
  }
  async listWebsiteReviews(s: Principal, ref: CampaignRef) {
    const x = await this.snapshot(s, ref, "admin"), reviews = x.registry.websiteReviews ?? { snapshots: [], withdrawals: [] };
    const sourceDigest = websiteSourceDigest(x.body!);
    return { revision: x.registry.revision, sourceDigest, notice: "Private review only. No hosted URL or publication exists.",
      addresses: (reviews.addresses ?? []).map(({ requestId: _key, ...a }) => a),
      rehearsals: (reviews.rehearsals ?? []).map(({ requestId: _key, ...r }) => ({ ...r, sourceCurrent: r.sourceDigest === sourceDigest, withdrawn: reviews.withdrawals.some(w => w.id === r.snapshotId) })),
      publication: { runtime: "off", publicUrl: null, entitlement: "pending", ownership: "pending", collision: "pending" },
      snapshots: reviews.snapshots.map(({ html: _html, requestId: _requestId, ...metadata }) => ({
        ...metadata, sourceCurrent: metadata.sourceDigest === sourceDigest,
        withdrawal: reviews.withdrawals.find(w => w.id === metadata.id) ?? null,
      })) };
  }
  async reviewWebsiteSnapshot(s: Principal, c: Extract<ServicesCommand, { op: "reviewWebsiteSnapshot" }>) {
    const x = await this.snapshot(s, c.ref, "admin");
    if (c.confirmed !== true || !hex(c.requestId) || !hex(c.sourceDigest) || !integer(c.expectedRevision) || !validWebsiteArtifact(c.artifact))
      fail("invalid", "Confirm an exact server-rendered private review snapshot.");
    if (websiteSourceDigest(x.body!) !== c.sourceDigest) fail("conflict", "Saved campaign changed. Review the current saved page again.");
    const reviews = x.registry.websiteReviews ?? { snapshots: [], withdrawals: [] };
    const existing = reviews.snapshots.find(q => q.requestId === c.requestId);
    if (existing) {
      if (existing.sourceDigest !== c.sourceDigest || existing.sha256 !== c.artifact.sha256)
        fail("conflict", "Review request ID was reused with changed source or content.");
      return { id: existing.id, sha256: existing.sha256, existing: true, privateOnly: true };
    }
    if (x.registry.revision !== c.expectedRevision) fail("conflict", "Private history changed. Reload and review before retrying.");
    if (reviews.snapshots.length >= 1000 || reviews.snapshots.reduce((n, q) => n + q.bytes, c.artifact.bytes) > WEBSITE_HISTORY_MAX_BYTES)
      fail("unavailable", "Private review history reached its technical safety limit. No history was removed.");
    const q: WebsiteSnapshot = { id: randomBytes(10).toString("hex"), requestId: c.requestId, sourceDigest: c.sourceDigest,
      ...c.artifact, reviewedBy: x.actor.email, reviewedAt: this.now() };
    reviews.snapshots.push(q); x.registry.websiteReviews = reviews; await this.commit(x, c.ref);
    return { id: q.id, sha256: q.sha256, existing: false, privateOnly: true };
  }
  async withdrawWebsiteReview(s: Principal, c: Extract<ServicesCommand, { op: "withdrawWebsiteReview" }>) {
    const x = await this.snapshot(s, c.ref, "admin"), reviews = x.registry.websiteReviews;
    if (!hex(c.id, 20) || !hex(c.sha256) || !integer(c.expectedRevision) || typeof c.reason !== "string" ||
      !c.reason.trim() || c.reason.length > 300 || /[\u0000-\u001f\u007f]/.test(c.reason)) fail("invalid", "Identify the exact private review and withdrawal reason.");
    const q = reviews?.snapshots.find(q => q.id === c.id);
    if (!q) fail("not-found", "Private website review not found.");
    if (q.sha256 !== c.sha256) fail("conflict", "Review identity changed.");
    const existing = reviews!.withdrawals.find(w => w.id === c.id);
    if (existing) {
      if (existing.reason !== c.reason.trim()) fail("conflict", "Withdrawal was already recorded with a different reason.");
      return { id: q.id, withdrawn: true, existing: true, privateOnly: true };
    }
    if (x.registry.revision !== c.expectedRevision) fail("conflict", "Private history changed. Reload before withdrawal.");
    reviews!.withdrawals.push({ id: q.id, by: x.actor.email, at: this.now(), reason: c.reason.trim() });
    await this.commit(x, c.ref);
    return { id: q.id, withdrawn: true, existing: false, privateOnly: true };
  }
  async list(s: Principal, ref: CampaignRef) {
    const x = await this.snapshot(s, ref);
    return { revision: x.registry.revision, requests: x.registry.requests.map(q => ({
      ...q, sourceCurrent: serviceSourceCurrent(x.body!, q.intake, q.sourceDigest),
      quoteDigest: q.quote ? serviceDigest(q.quote) : null,
      // Internal IDs, dispatch keys, organization mapping proof and artifact refs never enter the browser.
      binding: q.binding ? { service: q.binding.service, verified: true } : null,
      dispatch: q.dispatch ? { at: q.dispatch.at } : null, externalOrderId: undefined, eventIds: undefined,
      result: q.result ? { summary: q.result.summary, survey: q.result.survey, reviewedAt: q.result.reviewedAt, bytes: q.result.bytes } : null,
      // Never expose provider IDs or internal dispatch keys.
      surveyEmail: q.surveyEmail ? { status: q.surveyEmail.status, preparedBy: q.surveyEmail.preparedBy,
        preparedAt: q.surveyEmail.preparedAt, acceptedAt: q.surveyEmail.acceptedAt, draft: surveyEmailDraft(q.id, q.intake) } : null,
    })) };
  }
  async prepare(s: Principal, ref: CampaignRef, kind: "pir" | "survey", details: unknown, cptid?: number) {
    const x = await this.snapshot(s, ref, "edit");
    let source: ReturnType<typeof pirSource>;
    try { source = kind === "pir" ? pirSource(x.body!, cptid!, details) : surveySource(x.body!, details); }
    catch { return fail("invalid", kind === "pir" ? "Choose a saved, eligible prospect and supply city, state and relationship. No request was sent." : "Save survey questions, then supply purpose, audience, target and a contact. No service was dispatched."); }
    const scopeDigest = serviceDigest(source.intake);
    const existing = x.registry.requests.find(q => q.scopeDigest === scopeDigest && q.sourceDigest === source.sourceDigest && q.status !== "cancelled");
    if (existing) return { id: existing.id, existing: true };
    if (x.registry.requests.length >= 5000) fail("unavailable", "Service history safety limit reached; this is not a billing allowance.");
    const q: ServiceRequest = { id: randomBytes(10).toString("hex"), ...source, scopeDigest, createdAt: this.now(), createdBy: x.actor.email,
      status: "prepared", binding: null, quote: null, approval: null, dispatch: null, externalOrderId: null, eventIds: [], result: null, cancelledBy: null };
    x.registry.requests.push(q); await this.commit(x, ref); return { id: q.id, existing: false };
  }
  async cancel(s: Principal, ref: CampaignRef, id: string) {
    const x = await this.snapshot(s, ref, "edit"), q = this.request(x, id);
    if (!["prepared", "quoted", "cancelled"].includes(q.status) || q.surveyEmail && q.surveyEmail.status !== "prepared") fail("conflict", "This request has an approval or external history. Cancellation needs service-team review; no refund was assumed.");
    if (q.status === "cancelled") return { id, status: q.status };
    q.status = "cancelled"; q.cancelledBy = x.actor.email; await this.commit(x, ref); return { id, status: q.status };
  }
  async prepareSurveyEmail(s: Principal, ref: CampaignRef, id: string, scopeDigest: string, confirmed: boolean) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id); this.current(x, q);
    if (confirmed !== true || q.intake.kind !== "survey" || q.status !== "prepared" || scopeDigest !== q.scopeDigest)
      fail("conflict", "Review the exact saved survey scope and fixed recipient before preparing its email handoff.");
    if (q.surveyEmail) return { id, existing: true, status: q.surveyEmail.status };
    q.surveyEmail = { ...surveyEmailIdentity(ref, id, q.intake), preparedBy: x.actor.email, preparedAt: this.now(),
      status: "prepared", claimedAt: null, acceptedAt: null, providerId: null };
    await this.commit(x, ref); return { id, existing: false, status: "prepared" };
  }
  // TRUSTED SOURCE-ONLY MAIL CONTRACT. None of these methods is in runServices.
  async surveyEmailContext(s: Principal, ref: CampaignRef, id: string) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id); this.current(x, q);
    if (q.intake.kind !== "survey" || q.status !== "prepared" || !q.surveyEmail)
      fail("conflict", "A current administrator-reviewed survey email is required.");
    return { mail: q.surveyEmail, draft: surveyEmailDraft(q.id, q.intake) };
  }
  async claimSurveyEmail(s: Principal, ref: CampaignRef, id: string) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id); this.current(x, q);
    if (q.intake.kind !== "survey" || q.status !== "prepared" || !q.surveyEmail || q.surveyEmail.status !== "prepared")
      fail("conflict", "Email already claimed or not ready. Reconcile the original request; do not send again.");
    q.surveyEmail.status = "sending"; q.surveyEmail.claimedAt = this.now();
    await this.commit(x, ref); return { mail: q.surveyEmail, draft: surveyEmailDraft(q.id, q.intake) };
  }
  async finishSurveyEmail(s: Principal, ref: CampaignRef, id: string, key: string, providerId: string | null) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id); this.current(x, q);
    if (!q.surveyEmail || q.surveyEmail.key !== key || q.surveyEmail.status !== "sending")
      fail("conflict", "Email claim changed. Reconcile the original request; do not send again.");
    q.surveyEmail.status = providerId === null ? "unconfirmed" : "accepted";
    q.surveyEmail.providerId = providerId; q.surveyEmail.acceptedAt = providerId === null ? null : this.now();
    await this.commit(x, ref);
  }
  async authorize(s: Principal, ref: CampaignRef, id: string, quoteDigest: string, scopeDigest: string, confirmed: boolean) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id); this.current(x, q);
    if (!confirmed || !q.binding || !q.quote || q.quote.expiresAt <= this.now() || quoteDigest !== serviceDigest(q.quote) || scopeDigest !== q.scopeDigest)
      fail("conflict", "Review the current verified quote and exact scope before approval. No order or payment was sent.");
    if (q.status === "authorized") return { id, status: q.status };
    if (q.status !== "quoted") fail("conflict", "This quote is not awaiting approval.");
    q.approval = { by: x.actor.email, at: this.now(), quoteDigest, scopeDigest }; q.status = "authorized";
    await this.commit(x, ref); return { id, status: q.status };
  }
  // TRUSTED BRIDGE CONTRACT ONLY. Not accepted by the browser command dispatcher.
  async bind(s: Principal, ref: CampaignRef, id: string, binding: ServiceBinding) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id); this.current(x, q);
    if (!validBinding(binding) || binding.service !== (q.intake.kind === "pir" ? "prospect-intelligence" : "catapult-surveys") ||
        binding.verifiedAt > this.now() || q.status !== "prepared") fail("invalid", "Explicit service organization verification is required.");
    if (q.binding && serviceDigest(q.binding) !== serviceDigest(binding)) fail("conflict", "The verified organization cannot be silently replaced.");
    q.binding = binding; await this.commit(x, ref);
  }
  async claim(s: Principal, ref: CampaignRef, id: string, recover = false) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id); this.current(x, q);
    if (!q.binding || !q.quote || !q.approval) fail("conflict", "A verified organization, quote and administrator approval are required.");
    if (recover) {
      if (!["sending", "recovery-required"].includes(q.status) || !q.dispatch) fail("conflict", "Stored-order recovery is not available.");
    } else {
      if (q.status !== "authorized" || q.dispatch || q.quote.expiresAt <= this.now()) fail("conflict", "Order already claimed or quote expired. Recover by request key; do not submit again.");
      q.dispatch = { by: x.actor.email, at: this.now(), key: serviceDigest({ ref, id, scope: q.scopeDigest }) };
      q.status = "sending"; await this.commit(x, ref);
    }
    return { key: q.dispatch!.key, binding: q.binding, quote: q.quote, intake: q.intake, scopeDigest: q.scopeDigest };
  }
  async ambiguous(s: Principal, ref: CampaignRef, id: string) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id);
    if (q.status !== "sending") fail("conflict", "Service state changed.");
    q.status = "recovery-required"; await this.commit(x, ref);
  }
  async applyUpdate(s: Principal, ref: CampaignRef, id: string, update: ServiceUpdate) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id); this.current(x, q);
    if (!update || !exact(update, ["eventId", "externalOrderId", "scopeDigest", "organizationId", "status", "quote", "result"]) ||
        !text(update.eventId) || update.externalOrderId !== null && !text(update.externalOrderId) || !q.binding || update.organizationId !== q.binding.organizationId || update.scopeDigest !== q.scopeDigest)
      fail("invalid", "Service update does not match the verified organization and exact request scope.");
    // Hash the ACTUAL entire event, not only its caller-provided event ID.
    const event = serviceDigest(update), eventId = serviceDigest(update.eventId), previous = q.eventIds.find(e => e.id === eventId);
    if (previous && previous.digest !== event) fail("conflict", "A service event ID was replayed with changed content.");
    if (previous) return { id, status: q.status, existing: true };
    if (q.eventIds.length >= 1000 || q.status === "cancelled" || q.status === "delivered") fail("conflict", "Service history is final or needs review.");
    if (q.externalOrderId && q.externalOrderId !== update.externalOrderId) fail("conflict", "External order identity changed.");
    if (update.status === "quoted") {
      if (!["prepared", "quoted"].includes(q.status) || !validQuote(update.quote) || update.quote.scopeDigest !== q.scopeDigest ||
          update.quote.expiresAt <= this.now() || update.result !== null || update.externalOrderId !== null) fail("invalid", "Invalid or expired service quote.");
      q.quote = update.quote; q.status = "quoted";
    } else {
      const rank = { processing: 1, "in-review": 2, delivered: 3 };
      if (!["processing", "in-review", "delivered"].includes(update.status) || !q.dispatch || !q.approval ||
          !["sending", "recovery-required", "processing", "in-review"].includes(q.status) || update.quote !== null || !update.externalOrderId ||
          (q.status in rank && rank[update.status as keyof typeof rank] < rank[q.status as keyof typeof rank]) ||
          (update.status === "delivered" ? !validResult(update.result, q.intake) || update.result.reviewedAt > this.now() : update.result !== null))
        fail("invalid", "Only the existing service's reviewed, delivered result may be attached. No review gate was bypassed.");
      q.status = update.status; q.result = update.result;
    }
    q.externalOrderId = update.externalOrderId; q.eventIds.push({ id: eventId, digest: event }); await this.commit(x, ref);
    return { id, status: q.status, existing: false };
  }
  async delivered(s: Principal, ref: CampaignRef, id: string) {
    const x = await this.snapshot(s, ref), q = this.request(x, id); this.current(x, q);
    if (q.status !== "delivered" || !q.result || !q.binding || !q.externalOrderId) fail("not-found", "A staff-reviewed delivered result is not available.");
    return { result: q.result, binding: q.binding, externalOrderId: q.externalOrderId };
  }
  async bridgeContext(s: Principal, ref: CampaignRef, id: string) {
    const x = await this.snapshot(s, ref, "admin"), q = this.request(x, id); this.current(x, q);
    if (!q.binding || q.status === "cancelled") fail("conflict", "Verified service organization mapping is required.");
    return { binding: q.binding, scopeDigest: q.scopeDigest, intake: q.intake, key: q.dispatch?.key ?? null, externalOrderId: q.externalOrderId };
  }
}
export async function runServices(service: CampaignServices, s: Principal, c: ServicesCommand): Promise<unknown> {
  if (!c || typeof c !== "object") fail("invalid", "Invalid service request.");
  const fields = { requestWebsiteAddress: ["op", "ref", "kind", "value", "requestId", "expectedRevision"],
    rehearseWebsitePublication: ["op", "ref", "id", "sha256", "sourceDigest", "addressRequestId", "requestId", "expectedRevision", "confirmed"],
    listWebsiteReviews: ["op", "ref"], reviewWebsiteSnapshot: ["op", "ref", "sourceDigest", "artifact", "requestId", "expectedRevision", "confirmed"],
    withdrawWebsiteReview: ["op", "ref", "id", "sha256", "reason", "expectedRevision"],
    list: ["op", "ref"], preparePir: ["op", "ref", "cptid", "details"], prepareSurvey: ["op", "ref", "details"],
    cancel: ["op", "ref", "id"], prepareSurveyEmail: ["op", "ref", "id", "scopeDigest", "confirmed"], authorize: ["op", "ref", "id", "quoteDigest", "scopeDigest", "confirmed"] };
  if (!Object.prototype.hasOwnProperty.call(fields, c.op) || !exact(c, fields[c.op as keyof typeof fields])) fail("invalid", "Invalid service operation or fields.");
  switch (c.op) {
    case "requestWebsiteAddress": return service.requestWebsiteAddress(s, c);
    case "rehearseWebsitePublication": return service.rehearseWebsitePublication(s, c);
    case "listWebsiteReviews": return service.listWebsiteReviews(s, c.ref);
    case "reviewWebsiteSnapshot": return service.reviewWebsiteSnapshot(s, c);
    case "withdrawWebsiteReview": return service.withdrawWebsiteReview(s, c);
    case "list": return service.list(s, c.ref);
    case "preparePir": return service.prepare(s, c.ref, "pir", c.details, c.cptid);
    case "prepareSurvey": return service.prepare(s, c.ref, "survey", c.details);
    case "cancel": return service.cancel(s, c.ref, c.id);
    case "prepareSurveyEmail": return service.prepareSurveyEmail(s, c.ref, c.id, c.scopeDigest, c.confirmed === true);
    case "authorize": return service.authorize(s, c.ref, c.id, c.quoteDigest, c.scopeDigest, c.confirmed === true);
  }
}
