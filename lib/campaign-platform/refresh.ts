// Refresh is a pure, review-before-apply operation on one campaign. No screening or external writes.
import { buildGifts, type Constituent, type FieldMap, type TenantRecord } from "./tenant";
import { keyOf, newRecordKey, withIdentities } from "./identity";

const norm = (s: string) => s.trim().toLowerCase();
const idOf = (c: Constituent) => norm(c.profile?.id ?? "");
export type RefreshReview = {
  campaign: TenantRecord; matched: number; added: number; retained: number;
  protectedGifts: number; nameMatches: number; renamed: number; giftsProvided: boolean;
};

function validate(people: Constituent[], label: string) {
  const ids = new Set<string>(), names = new Set<string>(), keys = new Set<string>();
  for (const c of people) {
    const id = idOf(c), name = norm(c.name), key = keyOf(c);
    if (!name || names.has(name) || (id && ids.has(id)) || keys.has(key)) {
      throw new Error(`${label} has duplicate or ambiguous names / Prospect IDs. Correct these before refreshing.`);
    }
    names.add(name); if (id) ids.add(id); keys.add(key);
  }
}

/** Missing rows never delete. ID-less name matching requires an explicit opt-in.
 * Legacy gift provenance is unknowable, so gifts on those people remain protected.
 * A manual gift protects that person's whole gift ledger: never double count it by
 * guessing whether the new source file already includes it.
 */
export function reviewRefresh(t: TenantRecord, rows: string[][], map: FieldMap, allowNameFallback = false): RefreshReview {
  const giftsProvided = Number.isInteger(map.amount) && map.amount >= 0;
  const incoming = buildGifts(rows, map);
  if (incoming.problems.length) throw new Error(`Refresh not applied. ${incoming.problems.slice(0, 3).join("; ")}`);
  if (!incoming.constituents.length) throw new Error("The refresh file has no valid constituents.");
  const base = withIdentities(t);
  const old = base.constituents ?? [];
  validate(old, "Saved campaign"); validate(incoming.constituents, "Refresh file");
  const byId = new Map(old.filter((c) => idOf(c)).map((c) => [idOf(c), c]));
  const byName = new Map(old.map((c) => [norm(c.name), c]));
  const used = new Set<number>();
  const updates = new Map<number, Constituent>();
  const sourceNames = new Map<number, string>();
  let nameMatches = 0, renamed = 0;
  const added: Constituent[] = [];
  let next = base.nextCptid!;
  for (const fresh of incoming.constituents) {
    let match = idOf(fresh) ? byId.get(idOf(fresh)) : undefined;
    const sameName = byName.get(norm(fresh.name));
    if (match?.manual && norm(match.name) !== norm(fresh.name)) {
      throw new Error("A Prospect ID collides with a manually added person. Correct the source ID before refreshing.");
    }
    if (!match && sameName) {
      if (idOf(fresh) && idOf(sameName) && idOf(fresh) !== idOf(sameName)) {
        throw new Error("A name has different Prospect IDs in the file and saved campaign. Correct the IDs before refreshing.");
      }
      if (!allowNameFallback) throw new Error("A matching name has no shared Prospect ID. Enable name fallback after checking the file.");
      match = sameName; nameMatches++;
    }
    if (!match) {
      const cptid = next++;
      const c = { ...fresh, cptid, recordKey: newRecordKey([...old, ...added], cptid) };
      added.push(c); sourceNames.set(c.cptid, fresh.name); continue;
    }
    const cptid = match.cptid!;
    if (used.has(cptid)) throw new Error("Multiple file records match one saved person. Correct the source IDs.");
    used.add(cptid);
    if (match.name !== fresh.name && !match.manual) renamed++;
    // Imported facts update; manual people, screening and immutable identities win.
    const updated = match.manual ? match : {
      ...match, ...fresh, profile: { ...match.profile, ...fresh.profile },
      // An omitted / blank optional field is not an instruction to erase a
      // known fact or to lift a deceased / do-not-solicit exclusion.
      state: fresh.state || match.state, lifetime: fresh.lifetime ?? match.lifetime,
      largest: fresh.largest ?? match.largest, excluded: fresh.excluded ?? match.excluded,
      cptid, recordKey: match.recordKey,
    };
    updates.set(cptid, updated); sourceNames.set(cptid, fresh.name);
  }
  const people = [...old.map((c) => updates.get(c.cptid!) ?? c), ...added];
  validate(people, "Refreshed campaign");
  // Gift records still use display names, so explicitly rebind both imported and
  // manual historical gifts on ID-based renames; duplicate names are refused above.
  const originalByName = new Map(old.map((c) => [c.name, c]));
  const protectedIds = new Set(old.filter((c) => c.manual || t.gifts.some((g) =>
    g.donor === c.name && g.origin !== "import")).map((c) => c.cptid!));
  let protectedGifts = 0;
  for (const id of used) if (protectedIds.has(id)) protectedGifts++;
  const gifts = t.gifts.flatMap((g) => {
    const c = originalByName.get(g.donor);
    if (!c) throw new Error("A saved gift cannot be linked to a constituent. Resolve it before refreshing.");
    if (giftsProvided && used.has(c.cptid!) && !protectedIds.has(c.cptid!)) return [];
    return [{ ...g, donor: updates.get(c.cptid!)?.name ?? g.donor }];
  });
  for (const c of people.filter((c) => sourceNames.has(c.cptid!))) {
    if (protectedIds.has(c.cptid!)) continue;
    for (const g of incoming.gifts.filter((g) => g.donor === sourceNames.get(c.cptid!))) {
      gifts.push({ ...g, donor: c.name, origin: "import" });
    }
  }
  const campaign: TenantRecord = {
    ...base, constituents: people.map((c) => ({ ...c, given: gifts.filter((g) => g.donor === c.name).reduce((s, g) => s + g.amount, 0) })),
    gifts, nextCptid: next,
  };
  return { campaign, matched: used.size, added: added.length, retained: old.length - used.size, protectedGifts, nameMatches, renamed, giftsProvided };
}
