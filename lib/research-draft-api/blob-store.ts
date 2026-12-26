/** Gated private Blob ledger. Never writes the legacy profile/index paths. */
import { get, head, put, BlobNotFoundError, BlobPreconditionFailedError } from "@vercel/blob";
import { createHash } from "node:crypto";
import { atomicStore, emptyState, ReadContentionError, type CasTransport, type State } from "./store";
const PATH = "research-draft-api/v1/ledger.json";
const LIMIT = 32 * 1024 * 1024;
function validDate(s: unknown): boolean {
  return typeof s === "string" && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;
}
function stateFrom(bytes: Uint8Array): State {
  const s = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  // This is a proposed storage format, not a legacy migration or permissive reader.
  if (s?.version !== 1 || !s.records || !s.receipts || !s.rate ||
    [s.records, s.receipts, s.rate].some(v => typeof v !== "object" || Array.isArray(v)))
    throw new Error("invalid draft ledger");
  for (const [id, r] of Object.entries(s.records) as [string, any][]) {
    if (!/^[a-f0-9-]{36}$/.test(id) || r.id !== id || r.created_via !== "api" ||
      !["individual", "foundation"].includes(r.type) || !["draft", "approved", "sent_for_approval"].includes(r.status) ||
      !Number.isSafeInteger(r.revision) || r.revision < 1 ||
      !r.fields || typeof r.fields !== "object" || Array.isArray(r.fields) ||
      !r.data || typeof r.data !== "object" || Array.isArray(r.data) ||
      !validDate(r.created_at) || !validDate(r.updated_at))
      throw new Error("invalid draft ledger record");
  }
  for (const [id, r] of Object.entries(s.receipts) as [string, any][]) {
    if (!/^[a-f0-9]{64}$/.test(id) || !r || typeof r.digest !== "string" || !/^[a-f0-9]{64}$/.test(r.digest) ||
      !r.response || typeof r.response !== "object" || Array.isArray(r.response))
      throw new Error("invalid draft ledger receipt");
  }
  for (const [id, r] of Object.entries(s.rate) as [string, any][]) {
    if (!/^[a-zA-Z0-9-]{1,64}$/.test(id) || !r || !Number.isSafeInteger(r.minute) || r.minute < 0 ||
      !Number.isSafeInteger(r.count) || r.count < 1 || r.count > 60)
      throw new Error("invalid draft ledger rate counter");
  }
  return s;
}
const transport: CasTransport = {
  async read() {
    let before;
    try { before = await head(PATH); }
    catch (e) {
      if (e instanceof BlobNotFoundError) return { token: null, state: emptyState() };
      throw e;
    }
    {
      if (before.pathname !== PATH || before.size > LIMIT) throw new Error("invalid draft ledger size");
      const result = await get(PATH, { access: "private", useCache: false });
      if (!result?.stream) throw new Error("missing draft ledger stream");
      const reader = result.stream.getReader();
      const chunks: Uint8Array[] = []; let size = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > LIMIT) throw new Error("draft ledger exceeds limit");
          chunks.push(part.value);
        }
      } finally { await reader.cancel(); }
      const bytes = Buffer.concat(chunks);
      const after = await head(PATH);
      if (after.pathname !== PATH || after.size > LIMIT) throw new Error("invalid draft ledger metadata");
      if (before.etag !== after.etag) throw new ReadContentionError("draft ledger generation changed during read");
      if (before.size !== size || after.size !== size)
        throw new Error("draft ledger size mismatch");
      // Read twice to bind uncached bytes to the unchanged canonical HEAD token.
      const second = await get(PATH, { access: "private", useCache: false });
      if (!second?.stream) throw new Error("missing draft ledger verification stream");
      // Bounded first read + provider HEAD size gate; get token is NOT used as ifMatch.
      const verifyReader = second.stream.getReader(); const verifyChunks: Uint8Array[] = []; let verifySize = 0;
      try {
        while (true) {
          const p = await verifyReader.read(); if (p.done) break;
          verifySize += p.value.byteLength; if (verifySize > LIMIT) throw new Error("draft ledger exceeds limit");
          verifyChunks.push(p.value);
        }
      } finally { await verifyReader.cancel(); }
      const final = await head(PATH);
      if (final.pathname !== PATH || final.size > LIMIT) throw new Error("invalid draft ledger metadata");
      if (final.etag !== after.etag) throw new ReadContentionError("draft ledger generation changed during verification");
      if (final.size !== verifySize ||
        createHash("sha256").update(bytes).digest("hex") !== createHash("sha256").update(Buffer.concat(verifyChunks)).digest("hex"))
        throw new Error("draft ledger byte verification mismatch");
      return { token: final.etag, state: stateFrom(bytes) };
    }
  },
  async replace(token, state) {
    const bytes = JSON.stringify(state);
    if (Buffer.byteLength(bytes) > LIMIT) throw new Error("draft ledger full; operator review required");
    try {
      await put(PATH, bytes, { access: "private", contentType: "application/json",
        addRandomSuffix: false, allowOverwrite: token !== null, ...(token ? { ifMatch: token } : {}) });
      return true;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) return false;
      throw e;
    }
  },
};
export const draftBlobStore = () => atomicStore(transport);
