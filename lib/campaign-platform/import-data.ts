import type { FieldMap, TenantRecord } from "./tenant";

export type AnnualGiving = { fiscalYear: string; amount: number; raw: string; column: string };
export type SourceImport = { raw: string; headers: string[]; mapping: FieldMap };
export type ProfileDifference = { person: string; field: string; saved: string; incoming: string; protected: boolean };

/** Match deliberately labeled annual columns, not arbitrary numbers in headers. */
export function annualFields(headers: string[]) {
  return headers.flatMap((header, index) => {
    const m = header.trim().match(/^(?:annual giving\s*[-:]?\s*)?(?:FY|fiscal year)\s*(\d{4})(?:\s*[-:]?\s*(?:annual )?giving)?$/i) ??
      header.trim().match(/^(\d{4})\s+(?:annual )?giving$/i);
    return m && +m[1] >= 1900 && +m[1] <= 2199
      ? [{ key: `fy:${m[1]}:${index}`, label: `Annual giving · FY ${m[1]}`, required: false, hints: [header.toLowerCase()], group: "Giving history" }] : [];
  });
}

/** Retain exact input CSV bytes-as-text, including unmapped pertinent columns.
 * No append when an identical file/mapping is reapplied. Existing snapshots stay. */
export function captureImport(t: TenantRecord, source: { raw?: string; headers: string[] }, mapping: FieldMap): TenantRecord {
  if (source.raw === undefined) throw Error("Original import text is missing; reopen the source file before applying.");
  if (new TextEncoder().encode(source.raw).length > 2_000_000) throw Error("Source CSV exceeds the 2MB import limit. Use a smaller file; existing campaign data has not changed.");
  const item: SourceImport = { raw: source.raw, headers: source.headers.slice(), mapping: { ...mapping } };
  if (t.sourceImports?.some(s => s.raw === item.raw && JSON.stringify(s.mapping) === JSON.stringify(item.mapping))) return t;
  return { ...t, sourceImports: [...(t.sourceImports ?? []), item] };
}

export const IDENTITY_FIELDS = [
  ["first", "First name", 35], ["middle", "Middle name", 35], ["last", "Last name", 35],
  ["addr1", "Home address line 1", 60], ["addr2", "Home address line 2", 60],
  ["city", "Home city", 30], ["state", "Home state (two letters)", 2], ["zip", "Home ZIP / ZIP+4", 10],
] as const;

/** Explicit manual overlay. Stable identity, name, money and original files never
 * change. A later file cannot replace these corrections. Source guard downgrades
 * reviewed screening when the effective identity changes. */
export function correctIdentity(t: TenantRecord, cptid: number, expected: string, values: Record<string, string>): TenantRecord {
  const people = t.constituents ?? [], matches = people.filter(c => c.cptid === cptid);
  if (matches.length !== 1 || JSON.stringify([matches[0].recordKey, matches[0].profile, matches[0].state]) !== expected) throw Error("This record changed. Reopen it before saving identity corrections.");
  const patch: Record<string, string> = {};
  for (const [key, , max] of IDENTITY_FIELDS) {
    const v = values[key];
    if (typeof v !== "string" || v.length > max || /[\u0000-\u001f\u007f]/.test(v)) throw Error("Check the identity fields and their lengths.");
    patch[key] = key === "state" ? v.trim().toUpperCase() : v.trim();
  }
  if (patch.state && !/^[A-Z]{2}$/.test(patch.state)) throw Error("Use a two-letter state.");
  if (patch.zip && !/^\d{5}(?:-?\d{4})?$/.test(patch.zip)) throw Error("Use ZIP5 or ZIP+4.");
  return { ...t, constituents: people.map(c => c.cptid !== cptid ? c : {
    ...c, profile: { ...c.profile, ...patch }, state: patch.state,
    identityHistory: [...(c.identityHistory ?? []), {profile:{...c.profile},state:c.state}],
    identityOverrides: { ...c.identityOverrides, ...patch },
  }) };
}
