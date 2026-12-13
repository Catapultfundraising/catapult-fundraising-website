import "server-only";
import { NextResponse } from "next/server";
import { EMPLOYEE_ADVICE_CONTRACT } from "../dashboard-cat/shared-advice";
import { createPrivateAdviceReader } from "./private-reader.server";
import { bytesHash } from "./approved-knowledge";
import { publicationAuthorized, publishReviewedAdvice, type PublicationApproval, type RecurringPublicationPolicy, type PublicationStore } from "./publication";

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
      await beforeWrite();
      await put(path, Buffer.from(bytes), { access: "private", addRandomSuffix: false,
        allowOverwrite: false, contentType: "application/json", abortSignal: AbortSignal.timeout(5000) });
      const stored = await read(path, bytes.length);
      if (!stored || bytesHash(stored) !== hash) throw Error("artifact_unconfirmed");
    },
    async swap(bytes, etag, beforeWrite) {
      const { put } = await import("@vercel/blob");
      await beforeWrite();
      await put(`${prefix}active.json`, Buffer.from(bytes), { access: "private", addRandomSuffix: false,
        ifMatch: etag, contentType: "application/json", abortSignal: AbortSignal.timeout(5000) });
    },
  };
}
/** Independently installed AFTER a deployment exists, outside the advice corpus.
 * No caller-selected path, environment approval fallback, installation endpoint
 * or runtime-metadata echo grants authority. Every read is private and uncached.
 */
export async function readPublicationAuthority(runtime: {release: string; deployment: string}) {
  if (!/^[a-f0-9]{40}$/.test(runtime.release) || !/^dpl_[A-Za-z0-9]+$/.test(runtime.deployment))
    throw Error("runtime_identity");
  const path = `employee-advice/publication-policy/v1/${runtime.deployment}.json`;
  const { get } = await import("@vercel/blob");
  const result = await get(path, { access: "private", useCache: false, abortSignal: AbortSignal.timeout(2500) });
  if (!result || result.statusCode !== 200 || !result.stream || result.blob.pathname !== path ||
    !Number.isSafeInteger(result.blob.size) || result.blob.size <= 0 || result.blob.size > 8192)
    throw Error("authority_unavailable");
  const reader = result.stream.getReader(), parts: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > 8192) { await reader.cancel(); throw Error("authority_limit"); }
      parts.push(part.value);
    }
  } finally { reader.releaseLock(); }
  if (size !== result.blob.size) throw Error("authority_size");
  const bytes = Buffer.concat(parts);
  const approval = JSON.parse(new TextDecoder("utf-8", {fatal: true, ignoreBOM: true}).decode(bytes)) as PublicationApproval | RecurringPublicationPolicy;
  // Validate unique identity before accepting any caller body or corpus access.
  if (!approval || typeof approval !== "object" || Array.isArray(approval) ||
    approval.release !== runtime.release || approval.deployment !== runtime.deployment)
    throw Error("authority_identity");
  return { approval, hash: bytesHash(bytes) };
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
export function advicePublicationRoute(store = privatePublicationStore, authority = readPublicationAuthority) {
  return async (req: Request) => {
    if (process.env.CAT_ADVICE_PUBLICATION_ENABLED !== "1" ||
      !publicationAuthorized(req.headers.get("authorization"), process.env.CAT_ADVICE_PUBLICATION_CAPABILITY))
      return json({ state: "disabled_or_denied" }, 403);
    if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json")
      return json({ state: "invalid_request" }, 400);
    try {
      const runtime = { release: process.env.VERCEL_GIT_COMMIT_SHA ?? "", deployment: process.env.VERCEL_DEPLOYMENT_ID ?? "" };
      const installed = await authority(runtime);
      const raw = await boundedBody(req);
      const result = await publishReviewedAdvice(raw, installed.approval, EMPLOYEE_ADVICE_CONTRACT, store(), runtime,
        () => Date.now(), async () => {
          if ((await authority(runtime)).hash !== installed.hash) throw Error("authority_changed");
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
