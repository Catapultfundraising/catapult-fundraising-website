// Pure server-side challenge/attestation contract. No DNS lookup, provider or persistence.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
type Binding = { id: string; host: string; kind: "managed" | "client"; tenantId: string; campaignId: string };
type Target = { host: string; claimId: string; tenantId: string; campaignId: string };
export type HostingChallenge = Target & { kind: "launch-domain-challenge-v1"; hash: string; issuedAt: number; expiresAt: number };
export type HostingOwnership = Target & {
  kind: "managed" | "client"; projectId: string; branch: "campaign-platform-slice"; websiteRelease: string;
  verifiedAt: number; tlsReady: true; attachmentVerified: true; challenge: HostingChallenge | null;
};
const exact = (v: object, keys: string[]) => Object.keys(v).sort().join("|") === keys.slice().sort().join("|");
const hex = (s: unknown, n = 64): s is string => typeof s === "string" && new RegExp(`^[0-9a-f]{${n}}$`).test(s);
const epoch = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) > 0 && Number(n) <= 8640000000000000;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const target = (c: Binding): Target => ({ host: c.host, claimId: c.id, tenantId: c.tenantId, campaignId: c.campaignId });
const matches = (v: Target, c: Binding) => v.host === c.host && v.claimId === c.id && v.tenantId === c.tenantId && v.campaignId === c.campaignId;
function validBinding(c: Binding) {
  return c && hex(c.id, 20) && /^[a-z0-9.-]{3,253}$/.test(c.host) &&
    /^[a-z0-9-]{2,64}$/.test(c.tenantId) && typeof c.campaignId === "string" && c.campaignId.length > 0 && c.campaignId.length <= 64;
}
export function issueHostingChallenge(c: Binding, now: number) {
  if (!validBinding(c) || c.kind !== "client" || !epoch(now) || now + 86400000 > 8640000000000000) throw Error("invalid-domain-challenge");
  const value = `launch-hosting-v1=${randomBytes(32).toString("base64url")}`;
  const challenge: HostingChallenge = { ...target(c), kind: "launch-domain-challenge-v1", hash: hash(value), issuedAt: now, expiresAt: now + 86400000 };
  return { name: `_catapult-launch.${c.host}`, value, challenge }; // Value returned once; only challenge hash belongs in storage.
}
export function validHostingChallenge(q: HostingChallenge | null, c: Binding, now: number) {
  return !!q && exact(q, ["host", "claimId", "tenantId", "campaignId", "kind", "hash", "issuedAt", "expiresAt"]) &&
    q.kind === "launch-domain-challenge-v1" && c.kind === "client" && matches(q, c) && hex(q.hash) &&
    epoch(q.issuedAt) && epoch(q.expiresAt) && q.expiresAt > q.issuedAt && q.expiresAt - q.issuedAt <= 86400000 &&
    epoch(now) && now >= q.issuedAt && now < q.expiresAt;
}
/** Operator supplies exact authoritative TXT answer chunks; this function never resolves/fetches a URL. */
export function confirmHostingChallenge(q: HostingChallenge, c: Binding, txtAnswers: string[][], now: number) {
  if (!validBinding(c) || !validHostingChallenge(q, c, now) || !Array.isArray(txtAnswers) || txtAnswers.length > 20) return false;
  return txtAnswers.some(chunks => Array.isArray(chunks) && chunks.length <= 10 && chunks.every(s => typeof s === "string" && s.length <= 256) &&
    timingSafeEqual(Buffer.from(hash(chunks.join("")), "hex"), Buffer.from(q.hash, "hex")));
}
/** Typed attestation from an authoritative operator, not a browser checkbox.
 * TXT evidence must be confirmed before a client attestation is minted.
 */
export function createHostingOwnership(c: Binding, evidence: {
  projectId: string; websiteRelease: string; attachmentVerified: boolean; tlsReady: boolean;
  branch: string; challenge?: HostingChallenge; txtAnswers?: string[][];
}, now: number): HostingOwnership {
  if (!validBinding(c) || !epoch(now) || evidence.projectId !== "prj_DDFu5a2nVSrBhfP7pYdGIKkkljFU" ||
    evidence.branch !== "campaign-platform-slice" || !hex(evidence.websiteRelease, 40) || evidence.attachmentVerified !== true || evidence.tlsReady !== true ||
    !["managed", "client"].includes(c.kind) ||
    c.kind === "client" && (!evidence.challenge || !confirmHostingChallenge(evidence.challenge, c, evidence.txtAnswers ?? [], now)))
    throw Error("unverified-hosting-ownership");
  return { ...target(c), kind: c.kind, projectId: evidence.projectId, branch: "campaign-platform-slice", websiteRelease: evidence.websiteRelease,
    verifiedAt: now, tlsReady: true, attachmentVerified: true, challenge: c.kind === "client" ? structuredClone(evidence.challenge!) : null };
}
export function hostingOwnershipValid(p: HostingOwnership, c: Binding, websiteRelease: string, verifiedAt: number) {
  return !!p && exact(p, ["host", "claimId", "tenantId", "campaignId", "kind", "projectId", "branch", "websiteRelease", "verifiedAt", "tlsReady", "attachmentVerified", "challenge"]) &&
    matches(p, c) && p.kind === c.kind && p.projectId === "prj_DDFu5a2nVSrBhfP7pYdGIKkkljFU" && p.branch === "campaign-platform-slice" &&
    p.websiteRelease === websiteRelease && p.verifiedAt === verifiedAt && epoch(verifiedAt) && p.tlsReady === true && p.attachmentVerified === true &&
    (c.kind === "managed" ? p.challenge === null : validHostingChallenge(p.challenge, c, verifiedAt));
}
export const hostingOwnershipDigest = (p: HostingOwnership) => hash(JSON.stringify(p));
