import "server-only";
import { NextResponse } from "next/server";
import { EMPLOYEE_ADVICE_CONTRACT } from "../dashboard-cat/shared-advice";
import { createPrivateAdviceReader } from "./private-reader.server";
import { bytesHash } from "./approved-knowledge";
import { publicationAuthorized, publishReviewedAdvice, type PublicationApproval, type PublicationStore } from "./publication";

const prefix = EMPLOYEE_ADVICE_CONTRACT.prefix;
/** Only this audience's fixed existing storage paths. OIDC or existing Blob
 * credential resolution stays inside the installed SDK. No secrets exported.
 */
export function privatePublicationStore(): PublicationStore {
  const read = createPrivateAdviceReader("employee-advice/reviewed/v1/");
  return {
    async snapshot() {
      const { head } = await import("@vercel/blob");
      const path = `${prefix}active.json`;
      const before = await head(path, { abortSignal: AbortSignal.timeout(5000) });
      const bytes = await read(path, 64_000);
      const after = await head(path, { abortSignal: AbortSignal.timeout(5000) });
      if (!bytes || !before.etag || before.etag !== after.etag || before.size !== bytes.length ||
        after.size !== bytes.length || before.pathname !== path || after.pathname !== path)
        throw Error("snapshot_refused");
      return { bytes, etag: after.etag }; // unchanged canonical SDK ETag, never normalized
    },
    read: (hash, limit) => read(`${prefix}artifacts/${hash}.json`, limit),
    async create(hash, bytes, beforeWrite) {
      const path = `${prefix}artifacts/${hash}.json`;
      const { head, put, BlobNotFoundError } = await import("@vercel/blob");
      let exists = false;
      try {
        await head(path, { abortSignal: AbortSignal.timeout(5000) });
        exists = true;
      } catch (e) { if (!(e instanceof BlobNotFoundError)) throw Error("artifact_unavailable"); }
      if (exists) {
        const existing = await read(path, bytes.length);
        if (!existing) throw Error("artifact_unavailable");
        if (bytesHash(existing) !== hash) throw Error("artifact_conflict");
        return;
      }
      // A collision/ambiguous provider response stops the attempt. Reconcile
      // with GET; never retry writes, delete or overwrite an artifact.
      beforeWrite();
      await put(path, Buffer.from(bytes), { access: "private", addRandomSuffix: false,
        allowOverwrite: false, contentType: "application/json", abortSignal: AbortSignal.timeout(5000) });
      const stored = await read(path, bytes.length);
      if (!stored || bytesHash(stored) !== hash) throw Error("artifact_unconfirmed");
    },
    async swap(bytes, etag, beforeWrite) {
      const { put } = await import("@vercel/blob");
      beforeWrite();
      await put(`${prefix}active.json`, Buffer.from(bytes), { access: "private", addRandomSuffix: false,
        ifMatch: etag, contentType: "application/json", abortSignal: AbortSignal.timeout(5000) });
    },
  };
}
const json = (body: object, status: number) => NextResponse.json(body, {
  status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
});
async function boundedBody(req: Request) {
  if (!req.body) throw Error("body");
  const reader = req.body.getReader(), parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const x = await reader.read();
      if (x.done) break;
      size += x.value.length;
      if (size > 4_000_000) { await reader.cancel(); throw Error("body"); }
      parts.push(x.value);
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(Buffer.concat(parts)));
  } finally { reader.releaseLock(); }
}
/** Disabled before parsing config, reading storage or accepting any body.
 * Staff cookies, CRON_SECRET and source-revalidation credentials do not work.
 * Exact approval must be installed independently after reviewed activation.
 */
export function advicePublicationRoute(store = privatePublicationStore) {
  return async (req: Request) => {
    if (process.env.CAT_ADVICE_PUBLICATION_ENABLED !== "1" ||
      !publicationAuthorized(req.headers.get("authorization"), process.env.CAT_ADVICE_PUBLICATION_CAPABILITY))
      return json({ state: "disabled_or_denied" }, 403);
    if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
      return json({ state: "invalid_request" }, 400);
    try {
      const approval = JSON.parse(process.env.CAT_ADVICE_PUBLICATION_APPROVAL ?? "null") as PublicationApproval;
      const raw = await boundedBody(req);
      const result = await publishReviewedAdvice(raw, approval, EMPLOYEE_ADVICE_CONTRACT, store(), {
        release: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
        deployment: process.env.VERCEL_DEPLOYMENT_ID ?? "",
      });
      return json(result, 200);
    } catch {
      // CAS may already have succeeded. Never claim rollback or invite blind retry.
      return json({ state: "refused_or_unconfirmed", action: "reconcile_exact_manifest_no_automatic_retry" }, 409);
    }
  };
}

/** Read-only reconciliation survives write-flag pause and expired approval.
 * It cannot resume an incomplete publication or authorize another POST.
 */
export function advicePublicationStatus(store = privatePublicationStore) {
  return async (req: Request) => {
    if (!publicationAuthorized(req.headers.get("authorization"), process.env.CAT_ADVICE_PUBLICATION_CAPABILITY))
      return json({ state: "denied" }, 403);
    const query = new URL(req.url).searchParams, keys = Array.from(query.keys());
    const expected = query.get("manifestHash");
    if (keys.length !== 1 || keys[0] !== "manifestHash" || !expected || !/^[a-f0-9]{64}$/.test(expected) || req.body)
      return json({ state: "invalid_request" }, 400);
    try {
      const snapshot = await store().snapshot();
      const manifestHash = bytesHash(snapshot.bytes);
      return json({ state: manifestHash === expected ? "current" : "not_current", manifestHash }, 200);
    } catch { return json({ state: "unconfirmed" }, 409); }
  };
}
