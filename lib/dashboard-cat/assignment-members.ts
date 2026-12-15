// Product-neutral assignment selection extracted from main35c8b effective-assignment.ts.
export type Assignment = { solicitor: string; solicitor2: string; assignmentConflict?: boolean };
export const assignmentText = (v: unknown): string => {
  const s = String(v ?? "").trim();
  return /^unassigned$/i.test(s) ? "" : s;
};
/** A proven assignment in either column qualifies, even if the other is unresolved. */
export const isCampaignProspect = (a: Partial<Assignment>) => !!(assignmentText(a.solicitor) || assignmentText(a.solicitor2));
export const isUnassigned = (a: Assignment) => !a.assignmentConflict && !assignmentText(a.solicitor) && !assignmentText(a.solicitor2);

export function assignmentMembers(a: Partial<Assignment>): string[] {
  const members = Array.from(new Set([assignmentText(a.solicitor), assignmentText(a.solicitor2)].filter(Boolean)));
  return members.length ? members : [a.assignmentConflict ? "Needs assignment review" : "Unassigned"];
}
export const belongsToSolicitor = (a: Partial<Assignment>, name: string) => assignmentMembers(a).includes(name);
