import { createHash } from "node:crypto";
import { type WebsiteChunk } from "./lexical-retrieval";
import { createAdviceRetriever } from "./retrieval";

// Extracted from Launch's reviewed approved-knowledge owner. No default audience:
// each authenticated host must explicitly choose its independently reviewed contract.
export type KnowledgeContract = Readonly<{
  policy: string; audience: string; reviewKind: string; artifactKind: string;
  manifestKind: string; prefix: string;
}>;
export const MAX_KNOWLEDGE_BYTES = 1_000_000;
export type PublicationReview = {
  kind: string; artifactKind: "guidance" | "website" | "passages";
  policy: string; audience: string; candidateHash: string; sourceVersions: string[];
  approved: true; redactionsResolved: true; revoked: false; expiresAt: number;
};
export type ApprovedPassage = { id: string; source: string; sourceVersion: string; title: string; category: string; text: string; textHash: string };
export type ApprovedArtifact = { kind: string; review: PublicationReview; passages: ApprovedPassage[] };
export type KnowledgeManifest = {
  kind: string; revision: string; policy: string; audience: string;
  issuedAt: number; expiresAt: number; releases: string[];
  artifacts: { hash: string; bytes: number; count: number }[];
  revokedSources: string[];
};
const fail = (): never => { throw new Error("Approved knowledge validation failed"); };
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const exact = (v: unknown, keys: string[]) => object(v) && Object.keys(v).sort().join("|") === [...keys].sort().join("|");
const hex = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const text = (v: unknown, n: number): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= n && Array.from(v).every(c => c.charCodeAt(0) >= 32 || c === "\n" || c === "\t" || c === "\r");
const epoch = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= 8_640_000_000_000_000;
const unique = (v: unknown, max: number, test: (s: unknown) => boolean): v is string[] => Array.isArray(v) && v.length <= max && new Set(v).size === v.length && v.every(test);
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (object(v)) return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
  const encoded = JSON.stringify(v);
  if (encoded === undefined || (typeof v === "number" && !Number.isFinite(v))) return fail();
  return encoded;
}
export const knowledgeHash = (v: unknown) => createHash("sha256").update(canonical(v)).digest("hex");
export const bytesHash = (v: Uint8Array) => createHash("sha256").update(v).digest("hex");
export function createKnowledgePolicy(input: KnowledgeContract) {
  const contract = Object.freeze({ ...input });
  if (![contract.policy, contract.audience, contract.reviewKind, contract.artifactKind, contract.manifestKind].every(x=>text(x,100)) ||
      !/^[a-z0-9-]+\/[a-z0-9/-]+\/$/.test(contract.prefix) || contract.prefix.includes("..")) return fail();
/** Approval is reviewed material, never inferred from read access or sanitization alone. */
function approvePublication(candidate: unknown, raw: unknown, kind: PublicationReview["artifactKind"], now = Date.now()): PublicationReview {
  if (!exact(raw, ["kind","artifactKind","policy","audience","candidateHash","sourceVersions","approved","redactionsResolved","revoked","expiresAt"])) return fail();
  const r = raw as unknown as PublicationReview;
  if (r.kind !== contract.reviewKind || r.artifactKind !== kind || r.policy !== contract.policy || r.audience !== contract.audience ||
      r.approved !== true || r.redactionsResolved !== true || r.revoked !== false || !epoch(r.expiresAt) || r.expiresAt <= now ||
      !unique(r.sourceVersions, 4000, hex) || !r.sourceVersions.length || !hex(r.candidateHash) || r.candidateHash !== knowledgeHash(candidate)) return fail();
  return r;
}
function publishPassages(candidate: unknown, review: unknown, now = Date.now()): ApprovedArtifact {
  const r = approvePublication(candidate, review, "passages", now);
  return validateArtifact({ kind: contract.artifactKind, review: r, passages: candidate }, now);
}
/** Legacy artifacts retain their existing projection, never private trace/extra fields. */
function publishLegacy(candidate: unknown, review: unknown, kind: "guidance" | "website", now = Date.now()): unknown {
  approvePublication(candidate, review, kind, now);
  if (!Array.isArray(candidate) || !candidate.length || candidate.length > 8000) return fail();
  const ids = new Set<string>();
  for (const p of candidate) {
    if (kind === "website") {
      if (!exact(p, ["id","url","title","text"]) || !text(p.id, 100) || !text(p.title, 280) || !text(p.text, 3200) ||
          typeof p.url !== "string" || !/^https:\/\/(?:www\.)?catapultfr\.com\/[^\s?#]*$/.test(p.url)) return fail();
    } else if (!exact(p, ["topic","title","summary","points","qa"]) || !text(p.topic, 180) || !text(p.title, 280) ||
        !text(p.summary, 12000) || !Array.isArray(p.points) || !p.points.every((x: unknown) => text(x, 12000)) ||
        !Array.isArray(p.qa) || !p.qa.every((q: any) => exact(q, ["q","a"]) && text(q.q, 12000) && text(q.a, 12000))) return fail();
    const id = kind === "website" ? p.id : p.topic;
    if (ids.has(id)) return fail();
    ids.add(id);
  }
  if (new TextEncoder().encode(canonical(candidate)).length > 2_000_000) return fail();
  return candidate;
}
function validateArtifact(raw: unknown, now = Date.now()): ApprovedArtifact {
  if (!exact(raw, ["kind","review","passages"])) return fail();
  const a = raw as unknown as ApprovedArtifact;
  if (a.kind !== contract.artifactKind || !Array.isArray(a.passages) || !a.passages.length || a.passages.length > 2000) return fail();
  const review = approvePublication(a.passages, a.review, "passages", now), ids = new Set<string>();
  for (const p of a.passages) {
    if (!exact(p, ["id","source","sourceVersion","title","category","text","textHash"]) ||
        !hex(p.id) || ids.has(p.id) || !hex(p.source) || !hex(p.sourceVersion) || !text(p.title, 180) || !text(p.category, 100) ||
        !text(p.text, 3200) || !hex(p.textHash) || p.textHash !== knowledgeHash(p.text) || !review.sourceVersions.includes(p.sourceVersion)) return fail();
    ids.add(p.id);
  }
  if (new TextEncoder().encode(canonical(a)).length > MAX_KNOWLEDGE_BYTES) return fail();
  return a;
}
// Optional fourth argument preserves existing SHA-only callers, notably Launch.
// The employee runtime supplies its checkout-derived build identity explicitly.
function validateManifest(raw: unknown, release: string, now = Date.now(), fingerprint?: string | null): KnowledgeManifest {
  if (!exact(raw, ["kind","revision","policy","audience","issuedAt","expiresAt","releases","artifacts","revokedSources"])) return fail();
  const m = raw as unknown as KnowledgeManifest, { revision, ...body } = m;
  if (m.kind !== contract.manifestKind || m.policy !== contract.policy || m.audience !== contract.audience ||
      !epoch(m.issuedAt) || !epoch(m.expiresAt) || m.issuedAt > now || m.expiresAt <= now || m.expiresAt <= m.issuedAt ||
      !unique(m.releases, 50, x => typeof x === "string" && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(x)) ||
      !(typeof release === "string" && /^[a-f0-9]{40}$/.test(release) && m.releases.includes(release) ||
        hex(fingerprint) && m.releases.includes(fingerprint)) ||
      !unique(m.revokedSources, 8000, hex) || !Array.isArray(m.artifacts) || m.artifacts.length > 4 ||
      !m.artifacts.every(a => exact(a, ["hash","bytes","count"]) && hex(a.hash) && Number.isSafeInteger(a.bytes) && a.bytes > 0 &&
        a.bytes <= MAX_KNOWLEDGE_BYTES && Number.isSafeInteger(a.count) && a.count > 0 && a.count <= 2000) ||
      new Set(m.artifacts.map(x => x.hash)).size !== m.artifacts.length ||
      !hex(revision) || revision !== knowledgeHash(body)) return fail();
  return m;
}
/** Uncached active manifest is authoritative; only immutable hash-named index data is cached. */
function createApprovedKnowledge(read: KnowledgeReader, release: string, now = () => Date.now(), fingerprint?: string | null) {
  let cached: { signature: string; expiresAt: number; passages: ApprovedPassage[]; rank: ReturnType<typeof createAdviceRetriever> } | null = null;
  async function manifest() {
    const raw = await read(`${contract.prefix}active.json`, 64_000);
    if (!raw || raw.length > 64_000) return fail();
    return validateManifest(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)), release, now(), fingerprint);
  }
  return async function retrieve(question: string): Promise<KnowledgeSelection> {
    try {
      const m = await manifest(), signature = m.revision;
      if (cached && cached.expiresAt <= now()) cached = null;
      if (!cached || cached.signature !== signature) {
        const passages: ApprovedPassage[] = [];
        let expiresAt = m.expiresAt;
        for (const entry of m.artifacts) {
          const raw = await read(`${contract.prefix}artifacts/${entry.hash}.json`, entry.bytes);
          if (!raw || raw.length !== entry.bytes || bytesHash(raw) !== entry.hash) return fail();
          const a = validateArtifact(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)), now());
          expiresAt = Math.min(expiresAt, a.review.expiresAt);
          if (a.passages.length !== entry.count) return fail();
          passages.push(...a.passages);
        }
        if (new Set(passages.map(p => p.id)).size !== passages.length) return fail();
        const eligible = passages.filter(p => !m.revokedSources.includes(p.source));
        cached = { signature, expiresAt, passages: eligible, rank: createAdviceRetriever(eligible.map(p => ({ id: p.id, url: `approved:${p.source}`, title: `${p.category}: ${p.title}`, text: p.text }))) };
      }
      // A stale index is not authorization, including revocation during artifact reads.
      if ((await manifest()).revision !== signature) return fail();
      const index = cached;
      if (!index || index.signature !== signature || index.expiresAt <= now()) return fail();
      return { state: "available", revision: signature, passages: index.rank(question, 4), approvedCount: index.passages.length,
        recheck: async () => { try { return (await manifest()).revision === signature && index.expiresAt > now(); } catch { return false; } } };
    } catch {
      cached = null;
      return { state: "unavailable", revision: null, passages: [], approvedCount: 0, recheck: async () => false };
    }
  };
}
return { approvePublication, publishPassages, publishLegacy, validateArtifact, validateManifest, createApprovedKnowledge };
}
export type KnowledgeReader = (path: string, maximumBytes: number) => Promise<Uint8Array | null>;
export type KnowledgeSelection = { state: "inactive" | "available" | "unavailable"; revision: string | null; passages: WebsiteChunk[]; approvedCount: number; recheck: () => Promise<boolean> };
