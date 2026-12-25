import { createHash, randomUUID } from "node:crypto";
import { authenticate, parseKeys, type Scope } from "./auth";
import { ApiError, invalid, mergeFields, normalizeImages, toStored, validate, type Fields, type Kind } from "./model";
import type { AtomicStore, Draft } from "./store";
export interface Dependencies {
  enabled: boolean;
  keys: string | undefined;
  store?: AtomicStore;
  render?: (type: Kind, data: Fields) => Promise<Response>;
  now?: () => Date;
}
type Target = { create: Kind } | { id: string; pdf?: boolean };
const MAX_BODY = 25 * 1024 * 1024;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
function json(value: unknown, status = 200, extra: Record<string, string> = {}) {
  return Response.json(value, { status, headers: { ...headers, ...extra } });
}
function canonical(value: any): string {
  if (value === undefined) return "undefined";
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
  return JSON.stringify(value);
}
async function body(req: Request): Promise<unknown> {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers.get("content-type") || ""))
    throw new ApiError(415, "unsupported_media_type", "Use application/json; charset=utf-8.");
  const declared = req.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_BODY))
    throw new ApiError(413, "payload_too_large", "Body exceeds 25 MB.");
  const reader = req.body?.getReader();
  if (!reader) throw new ApiError(400, "invalid_json", "Body is not valid JSON.");
  const chunks: Uint8Array[] = []; let length = 0;
  try {
    while (true) {
      const part = await reader.read(); if (part.done) break;
      length += part.value.byteLength;
      if (length > MAX_BODY) throw new ApiError(413, "payload_too_large", "Body exceeds 25 MB.");
      chunks.push(part.value);
    }
  } finally { await reader.cancel(); }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))); }
  catch { throw new ApiError(400, "invalid_json", "Body is not valid UTF-8 JSON."); }
}
function response(r: Draft, warnings: string[] = []): Fields {
  const stars = r.type === "individual"
    ? (r.data.wealthRating ? 6 - Number(r.data.wealthRating.slice(2)) : undefined)
    : r.fields.rating?.stars || r.fields.star_rating;
  return {
    ...r.fields, id: r.id, type: r.type, status: "Draft", revision: r.revision,
    created_via: r.created_via, created_at: r.created_at, updated_at: r.updated_at,
    name: r.data.name, client_code: r.data.clientProfiler, cptid: r.data.catapultId,
    edit_url: `https://www.catapultfr.com/research/new/${r.type}?id=${r.id}`,
    pdf_url: `https://www.catapultfr.com/api/v1/research/drafts/${r.id}/pdf`,
    rating: stars ? { ...r.fields.rating, stars, ...(r.type === "individual" ? { stored_wealth_rating: r.data.wealthRating } : {}) } : null,
    warnings,
  };
}
function current(records: Record<string, Draft>, id: string): Draft {
  const r = records[id];
  if (!r || r.created_via !== "api") throw new ApiError(404, "not_found", "API draft not found.");
  if (r.status !== "draft") throw new ApiError(409, "not_draft", "Record is no longer a Draft.");
  return r;
}
export async function handle(req: Request, target: Target, deps: Dependencies): Promise<Response> {
  try {
    if (!deps.enabled) throw new ApiError(404, "not_found", "Not found.");
    const create = "create" in target;
    if (create ? req.method !== "POST" : !["GET", ...(target.pdf ? [] : ["PATCH"])].includes(req.method))
      return json({ error: { code: "method_not_allowed", message: "Method not allowed.", details: [] } }, 405);
    const scope: Scope = create ? "research:draft:create" : req.method === "PATCH" ? "research:draft:update" : "research:draft:read";
    const key = authenticate(req, scope, parseKeys(deps.keys));
    // Deliberately no environment-selected/in-memory production fallback.
    // The checked-in routes cannot write, even if someone sets the enable flag.
    if (!deps.store) throw new ApiError(503, "activation_required", "Draft API is held pending atomic portal integration.");
    const store = deps.store;
    const now = (deps.now || (() => new Date()))();
    if (!create && !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(target.id))
      throw new ApiError(404, "not_found", "API draft not found.");
    // Rate counters are shared/durable in the same coordinator, never per-process.
    const allowed = await store.transact(s => {
      const minute = Math.floor(now.getTime() / 60000);
      const bucket = s.rate[key.id];
      if (bucket?.minute === minute && bucket.count >= 60) return false;
      s.rate[key.id] = { minute, count: bucket?.minute === minute ? bucket.count + 1 : 1 };
      return true;
    });
    if (!allowed) return json({ error: { code: "rate_limited", message: "Rate limit exceeded.", details: [] } }, 429,
      { "Retry-After": String(60 - Math.floor(now.getTime() / 1000) % 60) });
    if (create) {
      const input = await body(req);
      const { fields, warnings } = validate(target.create, input, true);
      const normalized = await normalizeImages(fields);
      normalized.date_created ??= now.toISOString().slice(0, 10);
      const idem = req.headers.get("idempotency-key");
      if (idem !== null && !/^[\x21-\x7e]{1,200}$/.test(idem)) invalid("Idempotency-Key", "must be 1-200 printable ASCII characters");
      const digest = createHash("sha256").update(canonical(input)).digest("hex");
      const receiptId = idem ? createHash("sha256").update(`${key.id}\0${target.create}\0${idem}`).digest("hex") : null;
      const result = await store.transact(s => {
        if (receiptId && s.receipts[receiptId]) {
          const old = s.receipts[receiptId];
          if (old.digest !== digest) throw new ApiError(409, "idempotency_conflict", "Idempotency key was used with a different body.");
          return old.response;
        }
        const id = randomUUID();
        const r: Draft = { id, type: target.create, created_via: "api", status: "draft", revision: 1,
          created_at: now.toISOString(), updated_at: now.toISOString(), fields: normalized, data: toStored(target.create, normalized) };
        s.records[id] = r;
        const result = response(r, warnings);
        if (receiptId) s.receipts[receiptId] = { digest, response: result };
        return result;
      });
      return json(result, 201, { ETag: `"${result.revision}"` });
    }
    if (req.method === "PATCH") {
      const existing = await store.transact(s => structuredClone(current(s.records, target.id)));
      const { fields, warnings } = validate(existing.type, await body(req), false);
      const normalized = await normalizeImages(fields);
      const match = req.headers.get("if-match");
      if (match !== null && !/^"[1-9]\d{0,8}"$/.test(match)) invalid("If-Match", 'must be a quoted positive revision, for example "1"');
      const result = await store.transact(s => {
        const r = current(s.records, target.id);
        // Always pin the initial read, even without caller If-Match. No silent race retry.
        if (r.revision !== existing.revision || (match && match !== `"${r.revision}"`))
          throw new ApiError(412, "revision_mismatch", "Profile changed. Read back before editing.");
        const next = mergeFields(r.fields, normalized);
        const projected = toStored(r.type, next);
        const previousProjection = toStored(r.type, r.fields);
        // Preserve human fields/formatting not targeted by this PATCH, including
        // unknown future builder fields. Re-project only effective mapped changes.
        const data = { ...r.data };
        for (const [k, value] of Object.entries(projected))
          if (canonical(value) !== canonical(previousProjection[k])) data[k] = value;
        // API operations always keep lead email blank, even after a human edit.
        data.projectLeadEmail = "";
        if (canonical(next) !== canonical(r.fields) || canonical(data) !== canonical(r.data)) {
          r.fields = next; r.data = data; r.updated_at = now.toISOString(); r.revision++;
        }
        return response(r, warnings);
      });
      return json(result, 200, { ETag: `"${result.revision}"` });
    }
    const record = await store.transact(s => structuredClone(current(s.records, target.id)));
    if (target.pdf) {
      const params = new URL(req.url).searchParams;
      if (Array.from(params.keys()).some(k => k !== "revision")) invalid("query", "unknown query parameter");
      const revision = params.get("revision");
      if (params.getAll("revision").length > 1 || (revision !== null && revision !== String(record.revision)))
        invalid("revision", "only the current saved revision is retained");
      if (!deps.render) throw new ApiError(503, "activation_required", "PDF renderer unavailable.");
      const pdfData = structuredClone(record.data); delete pdfData.catapultRating;
      // No caller-provided URLs reach renderer Image fields: only normalized JPEG data URLs.
      const rendered = await deps.render(record.type, pdfData);
      if (rendered.status !== 200 || !rendered.headers.get("content-type")?.startsWith("application/pdf"))
        throw new ApiError(500, "internal_error", "PDF generation failed.");
      return new Response(rendered.body, { status: 200, headers: {
        ...headers, "Content-Type": "application/pdf",
        "Content-Disposition": rendered.headers.get("content-disposition") || 'attachment; filename="Draft Profile.pdf"',
        "X-Profile-Revision": String(record.revision), "X-Profile-Status": "Draft",
      } });
    }
    return json(response(record), 200, { ETag: `"${record.revision}"` });
  } catch (e) {
    // Deliberately do not log request data, bearer values or provider errors.
    const err = e instanceof ApiError ? e : new ApiError(500, "internal_error",
      "Request failed. Read back before retrying a write.");
    return json({ error: { code: err.code, message: err.message, details: err.details } }, err.status);
  }
}
