/**
 * Opt-in seam for API-owned records only. The caller checks the flag before
 * importing this module, so flag-absent legacy operations perform no ledger IO.
 */
import { draftBlobStore } from "./blob-store";
import { ApiError, fromStored, type Fields } from "./model";
import type { Draft } from "./store";
export const API_REVISION = "__draftApiRevision";
export const bridgeEnabled = () => process.env.RESEARCH_DRAFT_API_ENABLED === "true";
function entry(r: Draft) {
  return { id: r.id, name: r.data.name || "Untitled Prospect", status: r.status, type: r.type,
    updatedAt: r.updated_at, createdAt: r.created_at, apiRevision: r.revision };
}
export async function apiProfile(id: string) {
  return draftBlobStore().transact(s => {
    const r = Object.hasOwn(s.records, id) ? s.records[id] : undefined;
    if (!r) return null;
    return { name: r.data.name || "Untitled Prospect", status: r.status, type: r.type,
      data: { ...r.data, [API_REVISION]: r.revision }, updatedAt: r.updated_at };
  });
}
export async function apiProfiles() {
  return draftBlobStore().transact(s => Object.values(s.records).map(entry));
}
export async function saveApiProfile(params: {
  id?: string; name: string; status: "draft" | "sent_for_approval" | "approved";
  type?: "individual" | "foundation" | "corporate"; data: Fields;
}) {
  if (!params.id) return null;
  return draftBlobStore().transact(s => {
    const r = Object.hasOwn(s.records, params.id!) ? s.records[params.id!] : undefined;
    if (!r) {
      if (params.data?.[API_REVISION] !== undefined)
        throw new ApiError(409, "api_record_missing", "API-owned record is unavailable; no legacy copy was saved.");
      return null;
    }
    if (!params.data || typeof params.data !== "object" || Array.isArray(params.data) ||
      !Number.isSafeInteger(params.data[API_REVISION]) || params.data[API_REVISION] !== r.revision)
      throw new ApiError(412, "revision_mismatch", "Profile changed. Reload before saving.");
    if (params.type && params.type !== r.type)
      throw new ApiError(409, "profile_type_mismatch", "Profile type cannot change.");
    const data = structuredClone(params.data); delete data[API_REVISION];
    data.name = params.name || "Untitled Prospect";
    const fields = fromStored(r.type, data, r.fields);
    // A normal human save may intentionally promote the record. API callers can
    // no longer read/PATCH it after promotion; they cannot move it back to draft.
    if (JSON.stringify(data) !== JSON.stringify(r.data) || params.status !== r.status) {
      r.data = data; r.fields = fields; r.status = params.status;
      r.revision++; r.updated_at = new Date().toISOString();
    }
    return entry(r);
  });
}
export async function rejectApiDelete(id: string) {
  const owned = await draftBlobStore().transact(s => Object.hasOwn(s.records, id));
  if (owned) throw new ApiError(409, "api_delete_held", "Deleting API-created profiles is not supported in this release.");
}
