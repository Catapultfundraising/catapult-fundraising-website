import "server-only";
import { createHash } from "node:crypto";
import { AccessError, type CampaignRef, type Principal } from "./access-model";
import { CampaignServices, type ServiceUpdate, type ServiceBinding, type ServiceQuote } from "./services-model";
import type { ServiceIntake } from "./services-source";
// Required future bridge semantics: one externally atomic request-key/order/credit transaction,
// existing organization credit ledger, live catalog quote, and existing internal review gate.
// The current PI submitOrders mutation alone does NOT satisfy this idempotent contract.
export interface LaunchServiceBridge {
  quoteOrStatus(input: { requestId: string; binding: ServiceBinding; scopeDigest: string; intake: ServiceIntake; externalOrderId: string | null }): Promise<ServiceUpdate | null>;
  submitOnce(input: { requestKey: string; binding: ServiceBinding; quote: ServiceQuote; scopeDigest: string; intake: ServiceIntake }): Promise<ServiceUpdate>;
  findByRequestKey(input: { requestKey: string; binding: ServiceBinding }): Promise<ServiceUpdate | null>;
  reviewedPdf(input: { organizationId: string; externalOrderId: string; artifactRef: string }): Promise<Uint8Array>;
}
type Runtime = { enabled?: boolean; allowDispatch?: boolean; bridge?: LaunchServiceBridge };
/** No default bridge, secrets, environment lookup, prices, credit balance or automatic retries. */
export class LaunchServicesCoordinator {
  constructor(private service: CampaignServices, private runtime: Runtime = {}) {}
  private bridge() {
    if (!this.runtime.enabled || !this.runtime.bridge) throw new AccessError("unavailable", "Service commerce and dispatch are not activated. No external service request was sent.");
    return this.runtime.bridge;
  }
  async refresh(s: Principal, ref: CampaignRef, id: string) {
    const bridge = this.bridge(), context = await this.service.bridgeContext(s, ref, id);
    let update: ServiceUpdate | null;
    try { update = await bridge.quoteOrStatus({ requestId: id, ...context }); }
    catch { throw new AccessError("unavailable", "Service status could not be confirmed. Existing history was retained."); }
    if (!update) { await this.service.bridgeContext(s, ref, id); return { pending: true }; }
    // Rechecks role, exact request scope, mapping and CAS after external await.
    return this.service.applyUpdate(s, ref, id, update);
  }
  async dispatch(s: Principal, ref: CampaignRef, id: string, recover = false) {
    const bridge = this.bridge();
    if (!recover && !this.runtime.allowDispatch) throw new AccessError("unavailable", "Service dispatch has not been approved. No credits or payment were spent.");
    const claim = await this.service.claim(s, ref, id, recover);
    let update: ServiceUpdate | null;
    try {
      await this.service.bridgeContext(s, ref, id);
      // Claims and authoritative source reads can await durable storage. Recheck the
      // exact approved quote immediately before the external submission, not only
      // when claiming. Keep an expired claim locked for original-key reconciliation.
      // Recovery is a read of that original key and must remain possible after expiry.
      if (!recover && (!Number.isSafeInteger(claim.quote.expiresAt) || claim.quote.expiresAt <= Date.now()))
        throw new Error("Service quote expired before dispatch.");
      update = recover ? await bridge.findByRequestKey({ requestKey: claim.key, binding: claim.binding }) :
        await bridge.submitOnce({ requestKey: claim.key, binding: claim.binding, quote: claim.quote, scopeDigest: claim.scopeDigest, intake: claim.intake });
    } catch {
      try { await this.service.ambiguous(s, ref, id); } catch { /* No unsafe recovery write after revocation. */ }
      throw new AccessError("unavailable", "Order outcome is unconfirmed. Recover by request key; do not submit or pay again.");
    }
    if (!update) {
      await this.service.bridgeContext(s, ref, id);
      return { pending: true, message: "No external order confirmed. Submission remains locked; service-team reconciliation is required." };
    }
    return this.service.applyUpdate(s, ref, id, update);
  }
  async download(s: Principal, ref: CampaignRef, id: string) {
    const bridge = this.bridge(), original = await this.service.delivered(s, ref, id);
    let bytes: Uint8Array;
    try { bytes = await bridge.reviewedPdf({ organizationId: original.binding.organizationId, externalOrderId: original.externalOrderId, artifactRef: original.result.artifactRef }); }
    catch { throw new AccessError("unavailable", "Reviewed service result could not be retrieved."); }
    const current = await this.service.delivered(s, ref, id);
    if (JSON.stringify(original) !== JSON.stringify(current) || !(bytes instanceof Uint8Array) ||
        bytes.byteLength !== original.result.bytes || bytes.byteLength > 20000000 ||
        Buffer.from(bytes.subarray(0, 5)).toString() !== "%PDF-" ||
        createHash("sha256").update(bytes).digest("hex") !== original.result.sha256)
      throw new AccessError("unavailable", "Reviewed result identity or contents changed. No file was emitted.");
    return bytes;
  }
}
