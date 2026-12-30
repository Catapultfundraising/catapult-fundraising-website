import { assignedProspectRequest } from "./committee";
import { campaignDonorRequest, campaignProspectRequest, type CampaignDonorsPlan } from "./campaign-giving";
import { selectionWords } from "./presentation";
/** Bounded filter amendments, not a general natural-language query engine. No IO. */
import { parsePlan, planIntentProblem, FIELDS, type ReadPlan, type PeriodGivingPlan } from "./semantic";
import { recordedCents, resolveGivingPeriod, trustedPeriodClock } from "./period-giving";
import type { PortalClient } from "@/lib/portal-v2/clients";

export type CarriedPlan = ReadPlan | PeriodGivingPlan | CampaignDonorsPlan;
export const isCarriedPlan = (p: ReturnType<typeof parsePlan>): p is CarriedPlan =>
  !!p && (p.operation === "query" || p.operation === "details" || p.operation === "periodGiving" || p.operation === "campaignDonors");
const copy = (p: CarriedPlan) => JSON.parse(JSON.stringify(p)) as CarriedPlan;
type Field = keyof typeof FIELDS;
type Comparison = "eq" | "gt" | "gte" | "lt" | "lte";
const MONEY = "(\\$?\\s*\\d[\\d,]*(?:\\.\\d+)?\\s*[kmb]?)";
const OPERATORS = "(>=|≥|at\\s+least|<=|≤|at\\s+most|up\\s+to|greater\\s+than|more\\s+than|less\\s+than|over|above|under|below|>|<|exactly|equals?|=)";
const NAMES = "(?:who\\s+are\\s+(?:they|the\\s+(?:prospects|donors))|(?:list|show)\\s+(?:their\\s+|the\\s+)?names)";
const TARGETS = "(annual\\s+(?:recorded\\s+)?giving|period\\s+(?:giving|total)|(?:giving\\s+)?capacity|lifetime(?:\\s+giving)?|largest(?:\\s+gift)?|campaign\\s+pledges?|campaign\\s+(?:cash|gifts?)\\s+received)";
const targetField = (s: string): Field | "periodThreshold" | null =>
  /^(?:annual|period)/i.test(s) ? "periodThreshold" : /capacity/i.test(s) ? "capacityMin" :
  /lifetime/i.test(s) ? "lifetime" : /largest/i.test(s) ? "largest" :
  /pledge/i.test(s) ? "campaignPledged" : /received/i.test(s) ? "campaignReceived" : null;
const comparison = (s: string): Comparison => {
  const x = s.toLowerCase().replace(/\s+/g," ");
  return /^(>=|≥|at least)$/.test(x) ? "gte" : /^(<=|≤|at most|up to)$/.test(x) ? "lte" :
    /^(>|over|above|greater than|more than)$/.test(x) ? "gt" : /^(<|under|below|less than)$/.test(x) ? "lt" : "eq";
};
/** Exact canonical cents; no floating-point threshold arithmetic. */
export function amendmentDollars(raw: string): string | null {
  const m = /^\$?\s*(\d[\d,]*)(?:\.(\d{1,8}))?\s*([kmb])?$/i.exec(raw.trim());
  if (!m || m[1].length > 20 || (m[1].includes(",") && !/^\d{1,3}(?:,\d{3})+$/.test(m[1]))) return null;
  const fraction=m[2]??"", scale=BigInt(10)**BigInt(fraction.length);
  const units=BigInt(m[1].replace(/,/g,"")+fraction);
  const multiplier=({k:BigInt(1000),m:BigInt(1000000),b:BigInt(1000000000)} as Record<string,bigint>)[m[3]?.toLowerCase()??""]??BigInt(1);
  const c=units*multiplier*BigInt(100);
  if(c%scale!==BigInt(0))return null;
  const cents=c/scale, s=cents.toString().padStart(3,"0"), whole=s.slice(0,-2);
  return whole.length<=13?`${whole}.${s.slice(-2)}`:null;
}
const usd = (d: string) => `$${d.split(".")[0].replace(/\B(?=(\d{3})+(?!\d))/g,",")}.${d.split(".")[1]}`;
const reason = "This follow-up must be a complete single comparison or names request. Use New question for other changes; extra conditions cannot be omitted.";
type Amendment = { kind:"names" } | { kind:"comparison"|"includeBoundary"; field:Field|"periodThreshold"|null; op?:Comparison; amount:string; names:boolean };
function command(raw: string): Amendment | null {
  // Match the ENTIRE request. Quoted notes/literals and extra clauses are not commands.
  if(raw.length>2000 || /["'“”‘’]/.test(raw))return null;
  const s=raw.trim().replace(/[.!?]+$/,"").trim();
  if(new RegExp(`^${NAMES}$`,"i").test(s))return {kind:"names"};
  const include=new RegExp(`^(?:also\\s+)?include\\s+(?:the\\s+)?(?:people|donors|prospects|records)\\s+who\\s+(?:gave|donated|contributed)\\s+exactly\\s+${MONEY}\\s+(?:too|also|as\\s+well)$`,"i").exec(s);
  if(include){const amount=amendmentDollars(include[1]);return amount?{kind:"includeBoundary",field:"periodThreshold",amount,names:false}:null;}
  const m=new RegExp(`^(?:${TARGETS}\\s*(?:(?:is|of|to)\\s+)?)?${OPERATORS}\\s*${MONEY}(?:\\s+instead)?(?:\\s*,?\\s+and\\s+(${NAMES}))?$`,"i").exec(s);
  if(!m)return null;
  const amount=amendmentDollars(m[3]);
  return amount?{kind:"comparison",field:m[1]?targetField(m[1]):null,op:comparison(m[2]),amount,names:!!m[4]}:null;
}
/** Routing only. Remove bounded leading courtesy words, never substantive
 * conditions or text inside a literal. The service still receives the complete
 * ORIGINAL question for planning, deterministic guards and identical audit.
 * This does not expand the amendment grammar or approve any executable plan. */
export function standaloneRoutingCore(raw: string): string | null {
  if (raw.length > 2000) return null;
  let core = raw.trim();
  core = core.replace(/^please\s+/i, "");
  core = core.replace(/^(?:can|could|would|will)\s+you\s+(?:please\s+)?/i, "");
  core = core.replace(/^i(?:['’]d| would)\s+like\s+to\s+(?:see|know)\s+/i, "show ");
  core = core.replace(/^tell\s+me\s+/i, "");
  core = core.replace(/^(?:give\s+me\s+(?:a|the)\s+list\s+of|(?:the\s+)?names\s+of)\s+/i, "show ");
  // Unknown scaffolding and repeated/compound prefixes fail the existing
  // opening check below. No suffix, conjunction, number or negation is removed.
  return core;
}
/** Only self-contained questions leave signed refinement mode. Pronouns and
 * additive/comparator fragments never silently discard the existing selection. */
export function isStandaloneQuestion(raw: string): boolean {
  const text=standaloneRoutingCore(raw);
  if (text === null) return false;
  // A fully consumed campaign question may say "this campaign". Other
  // demonstratives, result sets and residual subsets are context, not a reset.
  if (campaignDonorRequest(text) || campaignProspectRequest(text) || assignedProspectRequest(text)) return true;
  if (/\b(?:list|group|set|selection|results?|matches|subset|cohort|remaining|rest|others|left)\b/i.test(text.replace(/^(?:please\s+)?list\b/i,""))) return false;
  if (/\b(?:they|them|their|those|these|instead|also|too|same|previous|above|below|this|that|it|its|ones|former|latter|remaining)\b|\b(?:from|in|of)\s+(?:the\s+|our\s+)?(?:list|group|set|selection|results?)\b|\blast\s+(?:list|query|results?)\b/i.test(text)) return false;
  // Complete advice/drafting instructions also start a new intent. This is
  // routing only: original bytes still reach the normal planner, document
  // admission and independent data-query audit. Dependent result-set words
  // above remain fenced; no carried query is silently rewritten here.
  if (/^(?:give\s+me|draft|write|prepare|create|explain|suggest|recommend|help\s+me|connect|adapt|tailor)\b/i.test(text)) return true;
  return /^(?:please\s+)?(?:how\s+(?:many|much)|who|which|what|list|show)\b/i.test(text) &&
    /\b(?:donors?|prospects?|portfolios?|solicitors?|campaign|pledges?|gifts?|given|gave|donated|contributed|capacity|CPTID)\b/i.test(text);
}
export function isAmendmentText(text: string) { return command(text)!==null; }
export function amendCarriedPlan(base: CarriedPlan, latest: string): {plan:CarriedPlan; change:string} | {clarify:string} {
  const cmd=command(latest);
  if(!cmd)return {clarify:reason};
  const p=copy(base);
  if (p.operation === "campaignDonors") {
    if(cmd.kind!=="names")return {clarify:"This campaign donor follow-up can only show names using the same received or pledged basis. Please state a complete new question for other conditions."};
    p.output="both";
    return {plan:p,change:"Include the campaign donor names using the same giving basis."};
  }
  const names=()=>{p.output="both";if(p.operation!=="periodGiving"&&!p.fields.includes("name")){if(p.fields.length>=10)return false;p.fields.unshift("name");}return true;};
  if(cmd.kind==="names"){
    if(!names())return {clarify:"The display already has the maximum fields. Use New question to request the exact columns including names."};
    const parsed=parsePlan(JSON.stringify(p));
    return isCarriedPlan(parsed)?{plan:parsed,change:"Include the prospect names in the result."}:{clarify:"This display amendment exceeds the typed plan limits. Please use New question."};
  }
  type Target = { field:Field|"periodThreshold"; op:Comparison; amount:string; group?:number; filter?:number };
  const targets:Target[]=[];
  if(p.operation==="periodGiving"&&p.threshold)targets.push({field:"periodThreshold",op:p.threshold.op,amount:p.threshold.amount});
  p.groups.forEach((g,gi)=>g.filters.forEach((f,fi)=>{
    if(f.field!=="cptid"&&FIELDS[f.field]==="number"&&typeof f.value==="number"&&["eq","gt","gte","lt","lte"].includes(f.op)){
      const cents=recordedCents(f.value);
      if(cents!==null){const s=cents.toString().padStart(3,"0");targets.push({field:f.field,op:f.op as Comparison,amount:`${s.slice(0,-2)}.${s.slice(-2)}`,group:gi,filter:fi});}
    }
  }));
  const candidates=targets.filter(t=>cmd.field===null||t.field===cmd.field);
  if(candidates.length!==1)return {clarify:"Please identify one existing numeric predicate to change. Multiple or missing targets cannot be inferred; use New question for a new filter."};
  const t=candidates[0];
  let op=cmd.op!;
  if(cmd.kind==="includeBoundary"){
    if(cmd.amount==="0.00")return {clarify:"This operation counts positive recorded donors. It cannot include zero-giving/non-donor identities; use a complete question to clarify the intended history coverage."};
    if(t.amount!==cmd.amount||!["gt","lt"].includes(t.op))return {clarify:"I can include only the exact same boundary of one existing strict annual comparison. Restate the full question for a different amount or condition."};
    op=t.op==="gt"?"gte":"lte";
  }
  if(t.field==="periodThreshold"&&p.operation==="periodGiving")p.threshold={op,amount:cmd.amount};
  else if(t.group!==undefined&&t.filter!==undefined)p.groups[t.group].filters[t.filter]={field:t.field as Field,op,value:Number(cmd.amount)};
  if(cmd.names&&!names())return {clarify:"The display already has the maximum fields. Use New question to request names and the exact columns."};
  const parsed=parsePlan(JSON.stringify(p));
  if(!isCarriedPlan(parsed))return {clarify:"That amendment exceeds the existing read-only plan limits. Please use New question."};
  // A strict whole-request include-boundary command has additive meaning, not
  // eq(boundary). Ground its proven canonical comparison, never a model repair.
  const canonical=t.field==="periodThreshold"?`annual giving ${op==="gte"?"at least":op==="lte"?"at most":op==="gt"?"more than":op==="lt"?"less than":"exactly"} $${cmd.amount}`:
    `${({capacityMin:"capacity",lifetime:"lifetime giving",largest:"largest gift",campaignPledged:"campaign pledge",campaignReceived:"campaign cash received"} as Partial<Record<Field,string>>)[t.field]??t.field} ${op==="gte"?"at least":op==="lte"?"at most":op==="gt"?"more than":op==="lt"?"less than":"exactly"} $${cmd.amount}`;
  // Only this whole-request numeric command can supply a signed baseline;
  // dates cannot be introduced, changed or removed by its grammar.
  const problem=planIntentProblem(parsed,[cmd.kind==="includeBoundary"?canonical:latest],base.operation==="campaignDonors"?undefined:base);
  if(problem)return {clarify:problem};
  return {plan:parsed,change:`${cmd.kind==="includeBoundary"?"Include the previously excluded exact boundary":"Change the comparison"} to ${op==="gte"?"at least":op==="lte"?"at most":op==="gt"?"more than":op==="lt"?"less than":"exactly"} ${usd(cmd.amount)}${cmd.names?" and include names":""}.`};
}
/** Frozen explicit year is signed and later executed unchanged across rollover. */
export function freezeCarriedPlan(client:PortalClient,plan:CarriedPlan,clock:ReturnType<typeof trustedPeriodClock>):CarriedPlan|null{
  const p=copy(plan);
  if(p.operation==="periodGiving"){
    const period=resolveGivingPeriod(client,p,clock);
    if("unavailable" in period)return null;
    p.period.year=period.year;
  }
  return p;
}
const labels:Record<Field,string>={cptid:"CPTID",name:"Prospect name",status:"Status",solicitor:"Primary solicitor",solicitor2:"Secondary solicitor",assigned:"Assigned to a primary or secondary solicitor",assignmentReview:"Assignment review",capacity:"Recorded giving capacity",capacityMin:"Giving capacity (minimum recorded)",lifetime:"Lifetime recorded giving",largest:"Largest recorded gift",city:"City",kind:"Record kind",last:"Last gift date",notes:"Prospect notes",campaignPledged:"Campaign pledge face value",campaignReceived:"Campaign cash received"};
const opWords={eq:"equals",contains:"contains the literal text",gt:"is more than",gte:"is at least",lt:"is less than",lte:"is at most",known:"is recorded",unknown:"is unknown/not recorded"} as const;
/** Complete deterministic review; literal values are JSON-quoted, never markup. */
export function reviewCarriedPlan(client:PortalClient,p:CarriedPlan,recordId?:number):string|null{
  if(p.operation==="campaignDonors")return `${client.toUpperCase()} · Check your read-only query\nCount current campaign donors with positive net ${p.basis==="received"?"cash received":"pledge face value"}, using the same donor identities as Campaign Gifts, including entries without a linked prospect record. Different donor identities can share a display name. No other conditions.\nShow the full count and at most ${p.limit} donor names starting at offset ${p.offset}. Confirm reads the latest saved campaign ledger without changing anything.`;
  const lines=[`${client.toUpperCase()} · Check your follow-up`,p.scope==="selected"?`Check only the prospect you have open (CPTID ${recordId??"not selected"}).`:"Check all prospects, regardless of status, except where the conditions below say otherwise."];
  if(p.operation==="periodGiving"){
    if(p.period.year===null)return null;
    const period=resolveGivingPeriod(client,p,trustedPeriodClock(new Date()));
    if("unavailable" in period)return null;
    lines.push(`Period: ${period.label}. Dates: ${period.start} inclusive to ${period.end} exclusive.`,
      "Count each donor once, using their cumulative recorded giving in this period after adjustments and refunds. Only positive net totals count, not individual gifts or campaign pledges. This is not a confirmation of cash received.",
      "Missing or incomplete annual history is excluded, not treated as zero giving. The file may not include every gift in this period.");
    lines.push(p.threshold?`Annual recorded giving ${opWords[p.threshold.op]} ${usd(p.threshold.amount)}.`:"Annual recorded giving must be positive.");
  }
  lines.push(p.groups.length ? `Conditions: ${selectionWords(p.groups)}.` : "No other conditions.");
  if(p.groups.some(g=>g.filters.some(f=>f.field==="capacityMin")))lines.push("Giving capacity uses the minimum of each recorded range, not personal wealth. Prospects without a usable rating are excluded from amount comparisons.");
  lines.push(`Output: ${p.output==="count"?"full matching count":p.output==="both"?"full matching count and prospect rows":"prospect rows and full matching count"}; at most ${p.limit} rows starting at offset ${p.offset}.`);
  if(p.operation!=="periodGiving")lines.push(`Displayed fields: ${p.fields.map(f=>labels[f]).join(", ")}.`);
  else lines.push("Displayed fields: prospect name, CPTID, cumulative recorded period giving.");
  lines.push(`Sort: ${p.sort.length?p.sort.map(s=>`${s.field==="periodTotal"?"Cumulative recorded period giving":labels[s.field as Field]} ${s.direction==="asc"?"ascending":"descending"}`).join(", "):"Name ascending (default)"}.`,
    "Confirm checks these exact conditions using the latest saved dashboard data. Results may change; no records, gifts or assignments will change.");
  const text=lines.join("\n");
  return text.length<=7000?text:null;
}
