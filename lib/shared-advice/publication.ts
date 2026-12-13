import { timingSafeEqual } from "node:crypto";
import { bytesHash, canonical, createKnowledgePolicy, knowledgeHash, type KnowledgeContract } from "./approved-knowledge";

export type PublicationStore = {
  snapshot: () => Promise<{ bytes: Uint8Array; etag: string }>;
  read: (hash: string, limit: number) => Promise<Uint8Array | null>;
  create: (hash: string, bytes: Uint8Array, beforeWrite: () => void | Promise<void>) => Promise<void>;
  swap: (bytes: Uint8Array, etag: string, beforeWrite: () => void | Promise<void>) => Promise<void>;
};
export type PublicationApproval = {
  packageHash: string; baselineHash: string; release: string; deployment: string;
  notBefore: number; expiresAt: number;
};
export type RecurringPublicationPolicy = {
  mode: "recurring"; policyVersion: "cat-weekly-append-v1"; release: string; deployment: string;
  notBefore: number; expiresAt: number; maxAdditions: number; maxBytes: number;
};
const exact = (v: unknown, keys: string[]): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).sort().join("|") === keys.sort().join("|");
const hex = (x: unknown): x is string => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
const deny = (): never => { throw Error("publication_refused"); };
const decode = (s: unknown, limit: number) => {
  if (typeof s !== "string" || s.length > Math.ceil(limit / 3) * 4 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s)) return deny();
  const b = Buffer.from(s, "base64");
  if (!b.length || b.length > limit || b.toString("base64") !== s) return deny();
  return b;
};
const parse = (b: Uint8Array): unknown => JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(b));

/** One exact body, deployment, release and bounded window. No source authority.
 * Throws only a fixed error; the HTTP owner must never return provider messages.
 */
export async function publishReviewedAdvice(raw: unknown, approval: PublicationApproval | RecurringPublicationPolicy,
  contract: KnowledgeContract, store: PublicationStore, runtime: {release: string; deployment: string},
  now = () => Date.now(), recheckAuthority?: () => Promise<void>) {
  const recurring = "mode" in (approval ?? {}) && (approval as RecurringPublicationPolicy).mode === "recurring";
  const authorized = () => {
    if (!(recurring
      ? exact(approval, ["mode","policyVersion","release","deployment","notBefore","expiresAt","maxAdditions","maxBytes"]) &&
        (approval as RecurringPublicationPolicy).policyVersion === "cat-weekly-append-v1" &&
        Number.isSafeInteger((approval as RecurringPublicationPolicy).maxAdditions) &&
        (approval as RecurringPublicationPolicy).maxAdditions > 0 && (approval as RecurringPublicationPolicy).maxAdditions <= 200 &&
        Number.isSafeInteger((approval as RecurringPublicationPolicy).maxBytes) &&
        (approval as RecurringPublicationPolicy).maxBytes > 0 && (approval as RecurringPublicationPolicy).maxBytes <= 2_800_000
      : exact(approval, ["packageHash","baselineHash","release","deployment","notBefore","expiresAt"]) &&
        hex((approval as PublicationApproval).packageHash) && hex((approval as PublicationApproval).baselineHash)) ||
      typeof approval.release !== "string" || !/^[a-f0-9]{40}$/.test(approval.release) ||
      typeof approval.deployment !== "string" || !/^dpl_[A-Za-z0-9]+$/.test(approval.deployment) ||
      approval.release !== runtime.release || approval.deployment !== runtime.deployment ||
      !Number.isSafeInteger(approval.notBefore) || !Number.isSafeInteger(approval.expiresAt) ||
      approval.notBefore <= 0 || approval.expiresAt <= approval.notBefore || (!recurring && approval.expiresAt - approval.notBefore > 900_000) ||
      now() < approval.notBefore || now() >= approval.expiresAt) return deny();
  };
  const beforeWrite = async () => {
    authorized();
    if (recheckAuthority) await recheckAuthority();
    authorized(); // fresh policy read itself may outlive the absolute window
  };
  authorized();
  if (!exact(raw, ["kind","baselineHash","release","manifest","artifacts","reviewReceipt"]) ||
    raw.kind !== "cat-weekly-publication-v1" || !hex(raw.baselineHash) ||
    (!recurring && (raw.baselineHash !== (approval as PublicationApproval).baselineHash || knowledgeHash(raw) !== (approval as PublicationApproval).packageHash)) ||
    raw.release !== approval.release ||
    !Array.isArray(raw.artifacts) || raw.artifacts.length < 2 || raw.artifacts.length > 4) return deny();
  if (Buffer.byteLength(canonical(raw), "utf8") > 4_000_000) return deny();
  const policy = createKnowledgePolicy(contract), manifestBytes = decode(raw.manifest, 64_000);
  const proposed = policy.validateManifest(parse(manifestBytes), runtime.release, now());
  if (canonical(proposed.releases) !== canonical([runtime.release]) || proposed.artifacts.length !== raw.artifacts.length) return deny();
  const blobs = raw.artifacts.map(x => decode(x, 1_000_000));
  const packageHash = knowledgeHash(raw);
  if (recurring && blobs.reduce((sum, b) => sum + b.length, manifestBytes.length) > (approval as RecurringPublicationPolicy).maxBytes) return deny();
  if (recurring) {
    const receipt = raw.reviewReceipt, { reviewReceipt: ignored, ...payload } = raw;
    void ignored;
    if (!exact(receipt, ["kind","payloadHash","candidateHash","sourceVersions","reviewedAt","completeSource","independentAudit","privacyCleared","meaningCleared","currentLibraryCompared","invalidatedSources"]) ||
      receipt.kind !== "cat-weekly-full-source-review-v1" || receipt.payloadHash !== knowledgeHash(payload) ||
      !hex(receipt.candidateHash) || !Array.isArray(receipt.sourceVersions) || !receipt.sourceVersions.length ||
      receipt.sourceVersions.length > 200 || receipt.sourceVersions.some(x => !hex(x)) ||
      new Set(receipt.sourceVersions).size !== receipt.sourceVersions.length ||
      receipt.completeSource !== true || receipt.independentAudit !== true || receipt.privacyCleared !== true ||
      receipt.meaningCleared !== true || receipt.currentLibraryCompared !== true ||
      canonical(receipt.invalidatedSources) !== "[]" ||
      !Number.isSafeInteger(receipt.reviewedAt) || (receipt.reviewedAt as number) > now() ||
      (receipt.reviewedAt as number) < now() - 86_400_000) return deny();
  }
  const proposedPassages = new Map<string, unknown>();
  let minimumExpiry = proposed.expiresAt;
  const artifactExpiries: number[] = [];
  for (let i = 0; i < blobs.length; i++) {
    const entry = proposed.artifacts[i], b = blobs[i];
    if (entry.hash !== bytesHash(b) || entry.bytes !== b.length) return deny();
    const a = policy.validateArtifact(parse(b), now());
    if (a.passages.length !== entry.count) return deny();
    artifactExpiries.push(a.review.expiresAt);
    for (const p of a.passages) {
      if (proposedPassages.has(p.id)) return deny();
      proposedPassages.set(p.id, p);
    }
  }
  const snapshot = await store.snapshot();
  // Exact-body replay is read-only, including after a lost CAS response. No
  // caller-claimed digest can replace the actual canonical-body check above.
  if (bytesHash(snapshot.bytes) === bytesHash(manifestBytes)) {
    for (let i = 0; i < blobs.length; i++) {
      const existing = await store.read(proposed.artifacts[i].hash, blobs[i].length);
      if (!existing || bytesHash(existing) !== bytesHash(blobs[i])) return deny();
    }
    authorized();
    // Reconciliation proves current bytes, not historical dispatch of this
    // particular receipt. No durable package-acceptance claim is fabricated.
    return { state: "already_current" as const, revision: proposed.revision, packageHash };
  }
  if (bytesHash(snapshot.bytes) !== raw.baselineHash) return deny();
  const priorRaw = parse(snapshot.bytes) as { releases?: unknown };
  if (!Array.isArray(priorRaw?.releases) || typeof priorRaw.releases[0] !== "string") return deny();
  const prior = policy.validateManifest(priorRaw, priorRaw.releases[0], now());
  if (prior.artifacts.length < 2 || proposed.artifacts.length < 2 ||
    canonical(prior.artifacts.slice(0, 2)) !== canonical(proposed.artifacts.slice(0, 2)) ||
    prior.expiresAt !== proposed.expiresAt || canonical(prior.revokedSources) !== canonical(proposed.revokedSources)) return deny();
  const priorIds = new Set<string>();
  for (const entry of prior.artifacts) {
    const b = await store.read(entry.hash, entry.bytes);
    if (!b || b.length !== entry.bytes || bytesHash(b) !== entry.hash) return deny();
    const a = policy.validateArtifact(parse(b), now());
    if (a.passages.length !== entry.count) return deny();
    minimumExpiry = Math.min(minimumExpiry, a.review.expiresAt);
    for (const p of a.passages) {
      if (priorIds.has(p.id) || canonical(proposedPassages.get(p.id)) !== canonical(p)) return deny();
      priorIds.add(p.id);
    }
  }
  // Consolidation is not expiry renewal, including the accepted tail passages.
  if (artifactExpiries.slice(2).some(expiry => expiry > minimumExpiry)) return deny();
  if (recurring) {
    const additions = Array.from(proposedPassages.entries()).filter(([id]) => !priorIds.has(id)).map(([, p]) => p) as {sourceVersion: string}[];
    const receipt = raw.reviewReceipt;
    const { reviewReceipt: ignored, ...payload } = raw;
    void ignored;
    if (approval.expiresAt > prior.expiresAt || additions.length === 0 || additions.length > (approval as RecurringPublicationPolicy).maxAdditions ||
      !exact(receipt, ["kind","payloadHash","candidateHash","sourceVersions","reviewedAt","completeSource","independentAudit","privacyCleared","meaningCleared","currentLibraryCompared","invalidatedSources"]) ||
      receipt.kind !== "cat-weekly-full-source-review-v1" || receipt.payloadHash !== knowledgeHash(payload) ||
      receipt.candidateHash !== knowledgeHash(additions) ||
      canonical(receipt.sourceVersions) !== canonical(Array.from(new Set(additions.map(p => p.sourceVersion))).sort()) ||
      receipt.completeSource !== true || receipt.independentAudit !== true || receipt.privacyCleared !== true ||
      receipt.meaningCleared !== true || receipt.currentLibraryCompared !== true ||
      canonical(receipt.invalidatedSources) !== "[]" ||
      !Number.isSafeInteger(receipt.reviewedAt) || (receipt.reviewedAt as number) > now() ||
      (receipt.reviewedAt as number) < now() - 86_400_000) return deny();
  }
  for (let i = 0; i < blobs.length; i++) {
    authorized();
    await store.create(proposed.artifacts[i].hash, blobs[i], beforeWrite);
  }
  authorized(); // awaited validation/upload cannot carry expired authority to CAS
  await store.swap(manifestBytes, snapshot.etag, beforeWrite);
  const final = await store.snapshot();
  if (bytesHash(final.bytes) !== bytesHash(manifestBytes)) return deny();
  return { state: "published" as const, revision: proposed.revision, packageHash };
}

export function publicationAuthorized(header: string | null, secret: string | undefined) {
  if (!secret || secret.length < 32 || secret.length > 256 || !header || header.length > 300) return false;
  const a = Buffer.from(header), b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
