// Private service intake. Snapshots do not enter campaign facts, public pages or CAT.
import { createHash } from "node:crypto";
export const serviceDigest = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
const exact = (v: object, keys: string[]) => Object.keys(v).sort().join("|") === keys.sort().join("|");
export function serviceText(v: unknown, max: number, required = false): string {
  if (typeof v !== "string" || v.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v) || required && !v.trim()) throw Error("invalid-service-text");
  return v.trim();
}
export type PirDetails = { city: string; state: string; relationship: string; address: string; employer: string; notes: string };
export type SurveyDetails = { purpose: string; audience: string; targetResponses: number; contactName: string; contactEmail: string; notes: string };
export type ServiceIntake =
  | { kind: "pir"; person: { cptid: number; recordKey: string; name: string }; details: PirDetails }
  | { kind: "survey"; campaignName: string; goal: number; details: SurveyDetails; questions: { id: string; text: string; options: string[]; multi: boolean }[] };
export function pirSource(body: string, cptid: number, supplied: unknown): { intake: ServiceIntake; sourceDigest: string } {
  const campaign = JSON.parse(body), people = campaign.constituents;
  if (!Number.isSafeInteger(cptid) || !Array.isArray(people)) throw Error("person-required");
  const matches = people.filter((p: { cptid: number }) => p.cptid === cptid);
  if (matches.length !== 1 || matches[0].excluded) throw Error("person-not-eligible");
  const person = matches[0], name = serviceText(person.name, 300, true), recordKey = serviceText(person.recordKey, 500, true);
  const d = supplied as PirDetails;
  if (!d || typeof d !== "object" || !exact(d, ["city", "state", "relationship", "address", "employer", "notes"])) throw Error("invalid-intake");
  const details: PirDetails = {
    city: serviceText(d.city, 150, true), state: serviceText(d.state, 2, true).toUpperCase(),
    relationship: serviceText(d.relationship, 1500, true), address: serviceText(d.address, 300),
    employer: serviceText(d.employer, 300), notes: serviceText(d.notes, 3000),
  };
  if (!/^[A-Z]{2}$/.test(details.state)) throw Error("state-required");
  return { intake: { kind: "pir", person: { cptid, recordKey, name }, details },
    sourceDigest: serviceDigest({ cptid, recordKey, name, state: person.state ?? "", profile: person.profile ?? {}, excluded: person.excluded ?? "" }) };
}
export function surveySource(body: string, supplied: unknown): { intake: ServiceIntake; sourceDigest: string } {
  const campaign = JSON.parse(body), d = supplied as SurveyDetails;
  if (!d || typeof d !== "object" || !exact(d, ["purpose", "audience", "targetResponses", "contactName", "contactEmail", "notes"])) throw Error("invalid-intake");
  const details: SurveyDetails = {
    purpose: serviceText(d.purpose, 3000, true), audience: serviceText(d.audience, 2000, true),
    targetResponses: d.targetResponses, contactName: serviceText(d.contactName, 200, true),
    contactEmail: serviceText(d.contactEmail, 254, true).toLowerCase(), notes: serviceText(d.notes, 3000),
  };
  if (!Number.isSafeInteger(d.targetResponses) || d.targetResponses < 1 || d.targetResponses > 100000 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.contactEmail)) throw Error("invalid-survey-scope");
  const saved = campaign.info?.survey?.questions;
  if (!Array.isArray(saved) || !saved.length || saved.length > 100) throw Error("save-survey-questions-first");
  const ids = new Set<string>();
  const questions = saved.map(q => {
    const id = serviceText(q.id, 100, true), text = serviceText(q.text, 2000, true);
    if (ids.has(id) || q.options !== undefined && (!Array.isArray(q.options) || q.options.length > 30) || q.multi !== undefined && typeof q.multi !== "boolean") throw Error("invalid-questions");
    ids.add(id);
    const options = (q.options ?? []).map((o: unknown) => serviceText(o, 500, true));
    if (new Set(options).size !== options.length) throw Error("duplicate-options");
    return { id, text, options, multi: q.multi === true };
  });
  const campaignName = serviceText(campaign.name, 300, true), goal = campaign.goal;
  if (typeof goal !== "number" || !Number.isFinite(goal) || goal <= 0) throw Error("invalid-goal");
  const source = { campaignName, goal, questions };
  return { intake: { kind: "survey", ...source, details }, sourceDigest: serviceDigest(source) };
}
export function serviceSourceCurrent(body: string, intake: ServiceIntake, sourceDigest: string) {
  try {
    const source = intake.kind === "pir" ? pirSource(body, intake.person.cptid, intake.details) : surveySource(body, intake.details);
    return source.sourceDigest === sourceDigest && serviceDigest(source.intake) === serviceDigest(intake);
  } catch { return false; }
}
export function validServiceIntake(intake: ServiceIntake): boolean {
  try {
    if (!intake || typeof intake !== "object") return false;
    if (intake.kind === "pir") {
      if (!exact(intake, ["kind", "person", "details"]) || !intake.person || !exact(intake.person, ["cptid", "recordKey", "name"])) return false;
      const source = pirSource(JSON.stringify({ constituents: [{ ...intake.person, state: "" }] }), intake.person.cptid, intake.details);
      return serviceDigest(source.intake) === serviceDigest(intake);
    }
    if (intake.kind !== "survey" || !exact(intake, ["kind", "campaignName", "goal", "details", "questions"]) || !Array.isArray(intake.questions) ||
        intake.questions.some(q => !q || !exact(q, ["id", "text", "options", "multi"]))) return false;
    const source = surveySource(JSON.stringify({ name: intake.campaignName, goal: intake.goal, info: { survey: { questions: intake.questions } } }), intake.details);
    return serviceDigest(source.intake) === serviceDigest(intake);
  } catch { return false; }
}
