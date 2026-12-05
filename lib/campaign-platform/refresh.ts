// Refresh is a pure, review-before-apply operation on one campaign. No screening or external writes.
import { buildGifts, type Constituent, type FieldMap, type TenantRecord } from "./tenant";
import { keyOf, newRecordKey, withIdentities } from "./identity";
import { ledgerTotals } from "./ledger";
import type { ProfileDifference } from "./import-data";
export type ReconciliationChoice = { action: "keep" | "replace" | "manual"; fingerprint: string };
export type ReconciliationEntry = {
  cptid: number; name: string; fingerprint: string; saved: ReturnType<typeof ledgerTotals>;
  incoming: ReturnType<typeof ledgerTotals>; manual: ReturnType<typeof ledgerTotals>;
  unknown: ReturnType<typeof ledgerTotals>; choice?: ReconciliationChoice["action"];
};

const norm = (s: string) => s.trim().toLowerCase();
const idOf = (c: Constituent) => norm(c.profile?.id ?? "");
export type RefreshReview = {
  campaign: TenantRecord; matched: number; added: number; retained: number;
  protectedGifts: number; nameMatches: number; renamed: number; giftsProvided: boolean;
  differences: ReconciliationEntry[]; unresolved: number;
  profileDifferences: ProfileDifference[];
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
export function reviewRefresh(t: TenantRecord, rows: string[][], map: FieldMap, allowNameFallback = false,
  choices?: Record<string, ReconciliationChoice>, headers: string[] = []): RefreshReview {
  const giftsProvided = Number.isInteger(map.amount) && map.amount >= 0;
  const incoming = buildGifts(rows, map, headers);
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
  const profileDifferences: ProfileDifference[] = [];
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
    for (const [field,value] of Object.entries(fresh.profile ?? {})) {
      const saved = match.profile?.[field] ?? "";
      if (value && saved !== value && !["amount","kind","date"].includes(field)) profileDifferences.push({
        person: match.name, field, saved, incoming: value, protected: !!match.manual || match.identityOverrides?.[field] !== undefined,
      });
    }
    if (fresh.annualGiving && JSON.stringify(match.annualGiving ?? []) !== JSON.stringify(fresh.annualGiving)) profileDifferences.push({
      person: match.name, field: "annualGiving", saved: JSON.stringify(match.annualGiving ?? []), incoming: JSON.stringify(fresh.annualGiving), protected: !!match.manual,
    });
    if (match.name !== fresh.name && !match.manual) renamed++;
    // Imported facts update; manual people, screening and immutable identities win.
    const updated = match.manual ? match : {
      ...match, ...fresh, profile: { ...match.profile, ...fresh.profile, ...match.identityOverrides },
      // An omitted / blank optional field is not an instruction to erase a
      // known fact or to lift a deceased / do-not-solicit exclusion.
      state: match.identityOverrides?.state ?? (fresh.state || match.state), lifetime: fresh.lifetime ?? match.lifetime,
      ...((match.annualGiving || fresh.annualGiving) ? { annualGiving: [...(match.annualGiving ?? []).filter(h => !fresh.annualGiving?.some(f => f.fiscalYear === h.fiscalYear)), ...(fresh.annualGiving ?? [])] } : {}),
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
  const differences: ReconciliationEntry[] = [];
  const effective = new Map<number, ReconciliationChoice["action"]>();
  if (choices && giftsProvided) for (const id of used) {
    const c = old.find(c => c.cptid === id)!;
    const saved = t.gifts.filter(g => g.donor === c.name);
    const incomingGifts = incoming.gifts.filter(g => g.donor === sourceNames.get(id));
    const a = ledgerTotals(saved), b = ledgerTotals(incomingGifts);
    // Any protected money requires a decision even when totals happen to match:
    // the file may already include that money and must not silently duplicate it.
    if (a.received !== b.received || a.outstanding !== b.outstanding || protectedIds.has(id) ||
      t.reconciliation?.entries.some(e => e.cptid === id && e.choice === "manual")) {
      const fingerprint = JSON.stringify([t.id, t.access?.tenantId ?? "", c.recordKey, c.profile, saved, incomingGifts]);
      const selected = choices[String(id)];
      const choice = selected?.fingerprint === fingerprint ? selected.action : undefined;
      if (choice && !["keep", "replace", "manual"].includes(choice)) throw new Error("Invalid reconciliation choice.");
      differences.push({ cptid: id, name: updates.get(id)?.name ?? c.name, fingerprint, saved: a, incoming: b,
        manual: ledgerTotals(saved.filter(g => g.origin === "manual")),
        unknown: ledgerTotals(saved.filter(g => !g.origin)), choice });
      // Manual reconcile is explicitly HELD, not silently considered reconciled.
      effective.set(id, choice ?? "keep");
    } else effective.set(id, "keep");
  }
  const gifts = t.gifts.flatMap((g) => {
    const c = originalByName.get(g.donor);
    if (!c) throw new Error("A saved gift cannot be linked to a constituent. Resolve it before refreshing.");
    if (choices && giftsProvided && used.has(c.cptid!)) {
      if (effective.get(c.cptid!) === "replace" && !c.manual && g.origin === "import") return [];
    } else if (giftsProvided && used.has(c.cptid!) && !protectedIds.has(c.cptid!)) return [];
    return [{ ...g, donor: updates.get(c.cptid!)?.name ?? g.donor }];
  });
  for (const c of people.filter((c) => sourceNames.has(c.cptid!))) {
    if (choices && used.has(c.cptid!)) {
      if (!giftsProvided || effective.get(c.cptid!) !== "replace" || c.manual) continue;
    } else if (protectedIds.has(c.cptid!)) continue;
    for (const g of incoming.gifts.filter((g) => g.donor === sourceNames.get(c.cptid!))) {
      gifts.push({ ...g, donor: c.name, origin: "import" });
    }
  }
  const campaign: TenantRecord = {
    ...base, constituents: people.map((c) => ({ ...c, given: gifts.filter((g) => g.donor === c.name).reduce((s, g) => s + g.amount, 0) })),
    gifts, nextCptid: next,
    ...(choices && giftsProvided ? { reconciliation: { at: new Date().toISOString(),
      entries: [...(t.reconciliation?.entries ?? []).filter(e => !used.has(e.cptid)), ...differences] } } : {}),
  };
  return { campaign, matched: used.size, added: added.length, retained: old.length - used.size, protectedGifts, nameMatches, renamed, giftsProvided,
    differences, profileDifferences, unresolved: differences.filter(d => !d.choice).length };
}
