import { put, get } from "@vercel/blob";
import { ApiError } from "./research-draft-api/model";
const apiBridgeEnabled = () => process.env.RESEARCH_DRAFT_API_ENABLED === "true";

export type ProfileStatus = "draft" | "sent_for_approval" | "approved";
// Which builder created this profile. Defaults to "individual" everywhere
// a profile predates this field, so old saved profiles keep working and
// routing to the correct editor/PDF endpoint without a migration step.
export type ProfileType = "individual" | "corporate" | "foundation";

export interface ProfileIndexEntry {
  id: string;
  name: string;
  status: ProfileStatus;
  type: ProfileType;
  updatedAt: string;
  createdAt: string;
}

const INDEX_PATH = "research-profiles/index.json";
const dataPath = (id: string) => `research-profiles/data/${id}.json`;

async function fetchJsonBlob<T>(pathname: string): Promise<T | null> {
  const result = await get(pathname, { access: "private", useCache: false });
  if (!result || !result.stream) return null;
  const text = await new Response(result.stream).text();
  return JSON.parse(text) as T;
}

async function readIndex(): Promise<ProfileIndexEntry[]> {
  const data = await fetchJsonBlob<ProfileIndexEntry[]>(INDEX_PATH);
  return (data ?? []).map((e) => ({ ...e, type: e.type || "individual" }));
}

async function writeIndex(entries: ProfileIndexEntry[]): Promise<void> {
  await put(INDEX_PATH, JSON.stringify(entries), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

export interface ProfileListing {
  profiles: ProfileIndexEntry[];
  apiProfilesUnavailable?: true;
}
/** Only this explicit interface permits a partial list; legacy read errors still throw. */
export async function profileListing(): Promise<ProfileListing> {
  const legacy = await readIndex();
  const sort = (entries: ProfileIndexEntry[]) => entries.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  if (!apiBridgeEnabled()) return { profiles: sort(legacy) };
  try {
    const api = await (await import("./research-draft-api/portal-bridge")).apiProfiles();
    const owned = new Set(legacy.map(e => e.id));
    return { profiles: sort([...legacy, ...api.filter(e => !owned.has(e.id))]) };
  } catch {
    // Do not turn API storage failure into a claim that API records do not exist.
    return { profiles: sort(legacy), apiProfilesUnavailable: true };
  }
}
/** Strict callers must opt into availability metadata before using a partial list. */
export async function listProfiles(): Promise<ProfileIndexEntry[]> {
  const listing = await profileListing();
  if (listing.apiProfilesUnavailable)
    throw new ApiError(503, "api_profiles_unavailable", "API-created profiles are temporarily unavailable.");
  return listing.profiles;
}

export interface ProfileEnvelope {
  name: string;
  status: ProfileStatus;
  type: ProfileType;
  data: any;
  updatedAt: string;
}

/** The legacy-only data namespace is authoritative for genuine legacy ownership. */
async function legacyProfile(id: string): Promise<ProfileEnvelope | null> {
  const envelope = await fetchJsonBlob<ProfileEnvelope>(dataPath(id));
  if (!envelope) return null;
  if (envelope.data?.__draftApiRevision !== undefined)
    throw new ApiError(409, "profile_identity_conflict", "API-tagged data cannot be treated as a legacy profile.");
  return { ...envelope, type: envelope.type || "individual" };
}
export async function getProfile(id: string): Promise<ProfileEnvelope | null> {
  if (apiBridgeEnabled()) {
    const legacy = await legacyProfile(id);
    if (legacy) return legacy;
    // Unknown identities remain fail-closed if API ownership cannot be established.
    return (await import("./research-draft-api/portal-bridge")).apiProfile(id);
  }
  const envelope = await fetchJsonBlob<ProfileEnvelope>(dataPath(id));
  if (!envelope) return null;
  return { ...envelope, type: envelope.type || "individual" };
}

export async function saveProfile(params: {
  id?: string;
  name: string;
  status: ProfileStatus;
  type?: ProfileType;
  data: any;
}): Promise<ProfileIndexEntry> {
  const tagged = params.data?.__draftApiRevision !== undefined;
  if (tagged && (!apiBridgeEnabled() || !params.id))
    throw new ApiError(409, "api_disabled", "API-created profiles are unavailable while the feature is disabled or their ID is missing.");
  if (apiBridgeEnabled() && params.id) {
    // An incoming API token always wins over legacy lookup, including stale tokens.
    // Untagged, positively known legacy records never depend on API storage health.
    if (tagged || !(await legacyProfile(params.id))) {
      const api = await (await import("./research-draft-api/portal-bridge")).saveApiProfile(params);
      if (api) return api;
    }
  }
  const id = params.id || crypto.randomUUID();
  const now = new Date().toISOString();
  const type: ProfileType = params.type || "individual";

  const envelope: ProfileEnvelope = {
    name: params.name || "Untitled Prospect",
    status: params.status,
    type,
    data: params.data,
    updatedAt: now,
  };
  await put(dataPath(id), JSON.stringify(envelope), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });

  const entries = await readIndex();
  const existing = entries.find((e) => e.id === id);
  const entry: ProfileIndexEntry = {
    id,
    name: params.name || "Untitled Prospect",
    status: params.status,
    // Once a profile is created as a given type, that type never changes on
    // subsequent saves even if the caller omits it -- only a brand-new
    // profile can set it.
    type: existing?.type || type,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  const next = [...entries.filter((e) => e.id !== id), entry];
  await writeIndex(next);
  return entry;
}

export async function deleteProfile(id: string): Promise<void> {
  if (apiBridgeEnabled() && !(await legacyProfile(id)))
    await (await import("./research-draft-api/portal-bridge")).rejectApiDelete(id);
  const entries = await readIndex();
  await writeIndex(entries.filter((e) => e.id !== id));
  // Note: the underlying data blob is intentionally left in place (cheap,
  // orphaned) rather than risking a delete-tool version mismatch; it is no
  // longer reachable from the index/list UI.
}
