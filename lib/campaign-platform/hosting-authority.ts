// Source-only hosting authority. No route, initializer, configuration reader or external operation.
import { createHash, randomBytes } from "node:crypto";
import { AccessError, CampaignAccess, hostingRegistryRef, validCampaignId, type AccessPort, type CampaignRef, type Principal } from "./access-model";
import { servicesId, parseServiceRegistry } from "./services-model";
import { validWebsiteReviews, websiteSourceDigest } from "./website-review";
import { hostingOwnershipValid, hostingOwnershipDigest, type HostingOwnership } from "./hosting-ownership";

export const HOSTING_LIMITS = { claims: 100, receipts: 1000, bytes: 1048576, forwardReceipts: 900, forwardBytes: 524288 } as const;
const RESERVED = new Set("www admin administrator api auth login logout signup register account accounts app assets static cdn mail email smtp imap pop ftp sftp dns ns1 ns2 support help status billing payments checkout privacy terms security abuse catapult campaigns".split(" "));
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const exact = (v: object, fields: string[]) => Object.keys(v).sort().join("|") === fields.slice().sort().join("|");
const text = (v: unknown, max = 300): v is string => typeof v === "string" && v === v.trim() && v.length > 0 && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v);
const hex = (v: unknown, n = 64): v is string => typeof v === "string" && new RegExp(`^[0-9a-f]{${n}}$`).test(v);
const integer = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0;
const epoch = (v: unknown): v is number => integer(v) && v > 0 && v <= 8640000000000000;
function fail(code: ConstructorParameters<typeof AccessError>[0], message: string): never { throw new AccessError(code, message); }
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function canonicalHostingHost(kind: unknown, value: unknown): string | null {
  if (!text(value, 253) || value !== value.toLowerCase()) return null;
  if (kind === "managed") return /^[a-z][a-z0-9-]{1,61}[a-z0-9]$/.test(value) && !value.includes("--") && !RESERVED.has(value) ? `${value}.campaigns.catapultfr.com` : null;
  if (kind !== "client" || !value.includes(".") || /^[\d.]+$/.test(value) ||
    value === "catapultfr.com" || value.endsWith(".catapultfr.com") ||
    /\.(?:localhost|local|internal|test|invalid|example|onion)$/.test(value)) return null;
  const parts = value.split(".");
  return /^[a-z]{2,63}$/.test(parts[parts.length - 1]) && parts.every(p => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(p)) ? value : null;
}
export function canonicalStoredHost(host: unknown, kind: unknown) {
  return typeof host === "string" && (kind === "managed"
    ? host.endsWith(".campaigns.catapultfr.com") && canonicalHostingHost(kind, host.slice(0, -".campaigns.catapultfr.com".length)) === host
    : canonicalHostingHost(kind, host) === host);
}
type Pointer = { snapshotId: string; sha256: string; sourceDigest: string; publishedAt: number };
type Verification = { proofRef: string; by: string; at: number };
type Grant = { id: string; issuedAt: number; expiresAt: number; websiteRelease: string; backendRelease: string };
export type HostingClaim = {
  id: string; host: string; kind: "managed" | "client"; tenantId: string; campaignId: string; by: string; at: number;
  state: "claimed" | "published" | "withdrawn"; verification: Verification | null; grant: Grant | null; pointer: Pointer | null;
  withdrawal: { by: string; at: number; reason: string } | null;
};
type Receipt = { requestId: string; digest: string; claimId: string; op: "claim" | "publish" | "rollback" | "withdraw"; by: string; at: number };
export type HostingRegistry = { kind: "launch-hosting-authority-v1"; version: 1; revision: number; claims: HostingClaim[]; receipts: Receipt[] };
/** Pure fixture/genesis format, not an installed initializer. Normal commands refuse a missing registry. */
export const emptyHostingRegistry = (): HostingRegistry => ({ kind: "launch-hosting-authority-v1", version: 1, revision: 0, claims: [], receipts: [] });
export function parseHostingRegistry(raw: string | null): HostingRegistry {
  try {
    if (raw === null || Buffer.byteLength(raw, "utf8") > HOSTING_LIMITS.bytes) throw 0;
    const r: HostingRegistry = JSON.parse(raw);
    if (!object(r) || !exact(r, ["kind", "version", "revision", "claims", "receipts"]) || r.kind !== "launch-hosting-authority-v1" ||
      r.version !== 1 || !integer(r.revision) || !Array.isArray(r.claims) || r.claims.length > HOSTING_LIMITS.claims ||
      !Array.isArray(r.receipts) || r.receipts.length > HOSTING_LIMITS.receipts || r.revision !== r.receipts.length) throw 0;
    const ids = new Set<string>(), hosts = new Set<string>(), requests = new Set<string>();
    for (const c of r.claims) {
      if (!object(c) || !exact(c, ["id", "host", "kind", "tenantId", "campaignId", "by", "at", "state", "verification", "grant", "pointer", "withdrawal"]) ||
        !hex(c.id, 20) || ids.has(c.id) || !canonicalStoredHost(c.host, c.kind) || hosts.has(c.host) ||
        !/^[a-z0-9-]{2,64}$/.test(c.tenantId) || !validCampaignId(c.campaignId) || !text(c.by, 254) || !epoch(c.at) || !["claimed", "published", "withdrawn"].includes(c.state)) throw 0;
      ids.add(c.id); hosts.add(c.host);
      if (c.verification !== null && (!object(c.verification) || !exact(c.verification, ["proofRef", "by", "at"]) ||
        !hex(c.verification.proofRef) || !text(c.verification.by, 254) || !epoch(c.verification.at) || c.verification.at < c.at)) throw 0;
      if (c.grant !== null && (!object(c.grant) || !exact(c.grant, ["id", "issuedAt", "expiresAt", "websiteRelease", "backendRelease"]) ||
        !hex(c.grant.id) || !epoch(c.grant.issuedAt) || !epoch(c.grant.expiresAt) || c.grant.expiresAt <= c.grant.issuedAt ||
        c.grant.expiresAt - c.grant.issuedAt > 20 * 60000 || !hex(c.grant.websiteRelease, 40) || !hex(c.grant.backendRelease, 40))) throw 0;
      if (c.pointer !== null && (!object(c.pointer) || !exact(c.pointer, ["snapshotId", "sha256", "sourceDigest", "publishedAt"]) ||
        !hex(c.pointer.snapshotId, 20) || !hex(c.pointer.sha256) || !hex(c.pointer.sourceDigest) || !epoch(c.pointer.publishedAt))) throw 0;
      if (c.withdrawal !== null && (!object(c.withdrawal) || !exact(c.withdrawal, ["by", "at", "reason"]) ||
        !text(c.withdrawal.by, 254) || !epoch(c.withdrawal.at) || c.withdrawal.at < c.at || !text(c.withdrawal.reason))) throw 0;
      if (c.state === "claimed" && (c.pointer || c.grant || c.verification || c.withdrawal) ||
        c.state === "published" && (!c.pointer || !c.grant || !c.verification || c.withdrawal ||
          c.pointer.publishedAt < Math.max(c.at, c.grant.issuedAt, c.verification.at) || c.pointer.publishedAt >= c.grant.expiresAt) ||
        c.state === "withdrawn" && (!c.withdrawal || c.pointer || c.grant || c.verification)) throw 0;
    }
    for (const e of r.receipts) {
      if (!object(e) || !exact(e, ["requestId", "digest", "claimId", "op", "by", "at"]) || !hex(e.requestId) || requests.has(e.requestId) ||
        !hex(e.digest) || !ids.has(e.claimId) || !["claim", "publish", "rollback", "withdraw"].includes(e.op) || !text(e.by, 254) || !epoch(e.at) ||
        Buffer.byteLength(JSON.stringify(e), "utf8") > 2048) throw 0;
      requests.add(e.requestId);
    }
    if (r.receipts.filter(e => e.op !== "withdraw").length > HOSTING_LIMITS.forwardReceipts) throw 0;
    for (const c of r.claims) {
      const events = r.receipts.filter(e => e.claimId === c.id);
      if (events.filter(e => e.op === "claim").length !== 1 || events[0]?.op !== "claim" ||
        events[0].by !== c.by || events[0].at !== c.at || events.some((e, i) => i > 0 && e.at < events[i - 1].at) ||
        events.filter(e => e.op === "withdraw").length !== (c.state === "withdrawn" ? 1 : 0) ||
        events.some((e, i) => e.op === "rollback" && !events.slice(0, i).some(p => p.op === "publish")) ||
        (c.state === "claimed" && events.some(e => e.op === "publish" || e.op === "rollback")) ||
        (c.state === "withdrawn" && events[events.length - 1].op !== "withdraw") ||
        (c.state === "published" && (!["publish", "rollback"].includes(events[events.length - 1].op) ||
          c.pointer!.publishedAt !== events[events.length - 1].at))) throw 0;
    }
    return r;
  } catch { return fail("unavailable", "Hosting authority is missing or needs review. No claim or history was reset."); }
}
export type HostingRuntime = { environment?: string; branch?: string; release?: string };
/** Only an explicitly installed operator owner may supply this. No route/env loader exists in A-source. */
export type HostingApproval = {
  kind: "fictional-hosting-preview-v1"; host: string; claimId: string; ref: CampaignRef; grantId: string;
  proofRef: string; approvedBy: string; verifiedAt: number; issuedAt: number; expiresAt: number;
  websiteRelease: string; backendRelease: string;
  ownership: HostingOwnership;
};
export function hostingApprovalValid(a: HostingApproval | null, c: HostingClaim, now: number, side: "website" | "backend", runtime: HostingRuntime) {
  return !!a && exact(a, ["kind", "host", "claimId", "ref", "grantId", "proofRef", "approvedBy", "verifiedAt", "issuedAt", "expiresAt", "websiteRelease", "backendRelease", "ownership"]) &&
    a.kind === "fictional-hosting-preview-v1" && a.host === c.host && a.claimId === c.id && object(a.ref) &&
    exact(a.ref, ["tenantId", "id"]) && a.ref.tenantId === c.tenantId && a.ref.id === c.campaignId &&
    hex(a.grantId) && hex(a.proofRef) && text(a.approvedBy, 254) && epoch(a.verifiedAt) && epoch(a.issuedAt) && epoch(a.expiresAt) &&
    a.verifiedAt >= c.at && a.verifiedAt <= a.issuedAt && a.issuedAt >= c.at && a.expiresAt > a.issuedAt && a.expiresAt - a.issuedAt <= 20 * 60000 &&
    epoch(now) && now >= a.issuedAt && now < a.expiresAt && hex(a.websiteRelease, 40) && hex(a.backendRelease, 40) &&
    hostingOwnershipValid(a.ownership, c, a.websiteRelease, a.verifiedAt) && a.proofRef === hostingOwnershipDigest(a.ownership) &&
    runtime.environment === "preview" && runtime.branch === (side === "website" ? "campaign-platform-slice" : "feat/campaign-platform-store") &&
    runtime.release === (side === "website" ? a.websiteRelease : a.backendRelease);
}
type Base = { ref: CampaignRef; requestId: string; expectedRevision: number };
export type HostingCommand =
  | Base & { op: "claim"; kind: "managed" | "client"; value: string }
  | Base & { op: "publish" | "rollback"; host: string; claimId: string; snapshotId: string; sha256: string; sourceDigest: string }
  | Base & { op: "withdraw"; host: string; claimId: string; reason: string };
function commandDigest(c: HostingCommand) {
  const { expectedRevision: _revision, ...value } = c;
  return hash(JSON.stringify(Object.fromEntries(Object.entries({ ...value, ref: { tenantId: c.ref.tenantId, id: c.ref.id } }).sort(([a], [b]) => a.localeCompare(b)))));
}
export class CampaignHosting {
  constructor(private access: CampaignAccess, private port: AccessPort, private now = () => Date.now(),
    private approval: () => HostingApproval | null = () => null, private runtime: () => HostingRuntime = () => ({})) {}
  async execute(s: Principal, c: HostingCommand) {
    if (!object(c) || !["claim", "publish", "rollback", "withdraw"].includes(c.op) || !hex(c.requestId) || !integer(c.expectedRevision) ||
      !object(c.ref) || !exact(c.ref, ["tenantId", "id"]) ||
      !exact(c, ["op", "ref", "requestId", "expectedRevision", ...(c.op === "claim" ? ["kind", "value"] : c.op !== "withdraw" ? ["host", "claimId", "snapshotId", "sha256", "sourceDigest"] : ["host", "claimId", "reason"])]))
      fail("invalid", "Identify an exact hosting operation.");
    const host = c.op === "claim" ? canonicalHostingHost(c.kind, c.value) : c.host;
    if (!text(host, 253) || c.op !== "claim" && !hex(c.claimId, 20) ||
      c.op === "withdraw" && !text(c.reason) || (c.op === "publish" || c.op === "rollback") && (!hex(c.snapshotId, 20) || !hex(c.sha256) || !hex(c.sourceDigest)))
      fail("invalid", "Identify a valid host and exact review.");
    const x = await this.access.read(s, c.ref, "admin");
    const serviceRaw = await this.port.read({ tenantId: c.ref.tenantId, id: servicesId(c.ref.id) });
    if (serviceRaw === null || x.state?.services !== true) fail("unavailable", "Saved website review history is required.");
    const raw = await this.port.read(hostingRegistryRef), r = parseHostingRegistry(raw), digest = commandDigest(c);
    const old = r.receipts.find(e => e.requestId === c.requestId);
    let claim = r.claims.find(q => q.host === host);
    if (old) {
      if (old.digest !== digest || old.by !== x.actor.email || !claim || old.claimId !== claim.id ||
        claim.tenantId !== c.ref.tenantId || claim.campaignId !== c.ref.id) fail("conflict", "Hosting request ID was reused with changed content or scope.");
      // Replay is a receipt, never a permission to republish or reopen a tombstone.
      return { claimId: claim.id, state: claim.state, revision: r.revision, existing: true };
    }
    if (r.revision !== c.expectedRevision) fail("conflict", "Hosting authority changed. Reconcile the exact request before retrying.");
    const now = this.now();
    if (!epoch(now)) fail("unavailable", "Hosting clock unavailable.");
    if (c.op !== "withdraw" && (r.receipts.length >= HOSTING_LIMITS.forwardReceipts || Buffer.byteLength(raw!, "utf8") >= HOSTING_LIMITS.forwardBytes))
      fail("unavailable", "Forward hosting capacity reached. Withdrawal remains available.");
    if (c.op === "claim") {
      parseServiceRegistry(serviceRaw, c.ref); // All existing service history must remain valid.
      if (claim) fail("conflict", "This hostname is already claimed or retained as a tombstone.");
      if (r.claims.length >= HOSTING_LIMITS.claims) fail("unavailable", "Hosting claim capacity reached.");
      claim = { id: randomBytes(10).toString("hex"), host, kind: c.kind, tenantId: c.ref.tenantId, campaignId: c.ref.id,
        by: x.actor.email, at: now, state: "claimed", verification: null, grant: null, pointer: null, withdrawal: null };
      r.claims.push(claim);
    } else {
      if (!claim || claim.id !== c.claimId || claim.tenantId !== c.ref.tenantId || claim.campaignId !== c.ref.id)
        fail("denied", "This campaign does not own the exact host claim.");
      if (claim.state === "withdrawn") fail("conflict", "This hostname is permanently retained as a tombstone.");
      if (c.op === "publish" || c.op === "rollback") {
        // Rollback moves only the public pointer to an exact retained review.
        // It never restores private campaign data or reopens a tombstoned host.
        if (c.op === "rollback" && claim.state !== "published") fail("conflict", "Publish this host before selecting an earlier review.");
        const a = this.approval();
        if (!hostingApprovalValid(a, claim, now, "backend", this.runtime())) fail("denied", "Verified operator approval and active preview hosting eligibility are required.");
        const services = parseServiceRegistry(serviceRaw, c.ref), reviews = services.websiteReviews;
        if (!reviews || !validWebsiteReviews(reviews)) fail("unavailable", "Website review history needs review.");
        const q = reviews.snapshots.find(q => q.id === c.snapshotId);
        if (!q || q.sha256 !== c.sha256 || q.sourceDigest !== c.sourceDigest ||
          c.op === "publish" && websiteSourceDigest(x.body!) !== q.sourceDigest || reviews.withdrawals.some(w => w.id === q.id))
          fail("conflict", "The exact website review is stale or withdrawn.");
        claim.state = "published"; claim.verification = { proofRef: a!.proofRef, by: a!.approvedBy, at: a!.verifiedAt };
        claim.grant = { id: a!.grantId, issuedAt: a!.issuedAt, expiresAt: a!.expiresAt, websiteRelease: a!.websiteRelease, backendRelease: a!.backendRelease };
        claim.pointer = { snapshotId: q.id, sha256: q.sha256, sourceDigest: q.sourceDigest, publishedAt: now };
      } else if (c.op === "withdraw") {
        // Fail-closed terminal closure does not depend on grant, source freshness or forward capacity.
        claim.state = "withdrawn"; claim.pointer = null; claim.grant = null; claim.verification = null;
        claim.withdrawal = { by: x.actor.email, at: now, reason: c.reason };
      }
    }
    r.receipts.push({ requestId: c.requestId, digest, claimId: claim.id, op: c.op, by: x.actor.email, at: now }); r.revision++;
    const next = JSON.stringify(r); parseHostingRegistry(next);
    if (c.op !== "withdraw" && (r.receipts.length > HOSTING_LIMITS.forwardReceipts || Buffer.byteLength(next, "utf8") > HOSTING_LIMITS.forwardBytes))
      fail("unavailable", "Forward hosting capacity reached. Nothing was changed.");
    await this.port.commit({ actor: x.actor, ref: c.ref, expected: x.raw, expectedBody: x.body!,
      services: { expected: serviceRaw, next: serviceRaw }, hosting: { expected: raw, next } });
    return { claimId: claim.id, state: claim.state, revision: r.revision, existing: false };
  }
}
