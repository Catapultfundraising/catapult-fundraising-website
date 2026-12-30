import type { Constituent, TenantRecord } from "./tenant";

export const CPTID_BASE = 100001;
export const keyOf = (c: Constituent) => c.recordKey ?? (c.profile?.id || c.name).trim().toLowerCase();

/** Do not let a generated overlay key shadow a legacy source ID or name. */
export function newRecordKey(people: Constituent[], cptid: number): string {
  const used = new Set(people.map(keyOf));
  let key = `cptid:${cptid}`;
  while (used.has(key)) key += ":";
  return key;
}

/** One-time migration retains legacy positional IDs and overlay keys. After that,
 * IDs and overlay keys travel with the person, not their array position or name.
 * The persisted high-water mark prevents reuse after a later removal.
 */
export function withIdentities(t: TenantRecord): TenantRecord {
  const list = t.constituents ?? [];
  const ids = new Set<number>();
  const reserved = new Set(list.flatMap((c) => c.cptid === undefined ? [] : [c.cptid]));
  const people = list.map((c, i) => {
    const cptid = c.cptid ?? CPTID_BASE + i;
    if (!Number.isSafeInteger(cptid) || cptid < CPTID_BASE || ids.has(cptid) || (c.cptid === undefined && reserved.has(cptid))) {
      throw new Error("Campaign constituent identities need repair before editing or refreshing.");
    }
    ids.add(cptid);
    return { ...c, cptid, recordKey: keyOf(c) };
  });
  const nextCptid = people.reduce((n, c) => Math.max(n, c.cptid + 1), t.nextCptid ?? CPTID_BASE);
  if (!Number.isSafeInteger(nextCptid)) throw new Error("Invalid campaign identity counter.");
  return { ...t, constituents: people, nextCptid };
}
