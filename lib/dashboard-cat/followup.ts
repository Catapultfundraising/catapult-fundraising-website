/** Bounded filter amendments, not a general natural-language query engine. No IO. */
import { parsePlan, planIntentProblem, FIELDS, type ReadPlan, type PeriodGivingPlan } from "./semantic";
import { recordedCents, resolveGivingPeriod, trustedPeriodClock } from "./period-giving";
import type { PortalClient } from "@/lib/portal-v2/clients";

export type CarriedPlan = ReadPlan | PeriodGivingPlan;
export const isCarriedPlan = (p: ReturnType<typeof parsePlan>): p is CarriedPlan =>
  !!p && (p.operation === "query" || p.operation === "details" || p.operation === "periodGiving");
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
/** Recognized dependent text without verified state must not fall into history planning. */
export function isAmendmentText(text: string) { return command(text)!==null; }
export function amendCarriedPlan(base: CarriedPlan, latest: string): {plan:CarriedPlan; change:string} | {clarify:string} {
  const cmd=command(latest);
  if(!cmd)return {clarify:reason};
  const p=copy(base);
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
  const problem=planIntentProblem(parsed,[cmd.kind==="includeBoundary"?canonical:latest]);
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
const labels:Record<Field,string>={cptid:"CPTID",name:"Prospect name",status:"Status",solicitor:"Primary solicitor",solicitor2:"Secondary solicitor",assigned:"Assigned to a primary or secondary solicitor",assignmentReview:"Assignment review",capacity:"Recorded giving capacity",capacityMin:"Giving-capacity lower bound",lifetime:"Lifetime recorded giving",largest:"Largest recorded gift",city:"City",kind:"Record kind",last:"Last gift date",notes:"Prospect notes",campaignPledged:"Campaign pledge face value",campaignReceived:"Campaign cash received"};
const opWords={eq:"equals",contains:"contains the literal text",gt:"is more than",gte:"is at least",lt:"is less than",lte:"is at most",known:"is recorded",unknown:"is unknown/not recorded"} as const;
/** Complete deterministic review; literal values are JSON-quoted, never markup. */
export function reviewCarriedPlan(client:PortalClient,p:CarriedPlan,recordId?:number):string|null{
  const lines=[`${client.toUpperCase()} · Read-only query review`,p.scope==="selected"?`Scope: selected prospect CPTID ${recordId??"not selected"}.`:"Scope: full current file; all statuses unless restricted below."];
  if(p.operation==="periodGiving"){
    if(p.period.year===null)return null;
    const period=resolveGivingPeriod(client,p,trustedPeriodClock(new Date()));
    if("unavailable" in period)return null;
    lines.push(`Period: ${period.label}. Dates: ${period.start} inclusive to ${period.end} exclusive.`,
      "Measure: cumulative signed recorded historical giving per unique current surviving donor with positive net giving; not single gifts, pledges or verified cash.",
      "Unknown, missing or undated/invalid annual history is excluded, never treated as zero. The source file may not contain a complete year.");
    lines.push(p.threshold?`Annual recorded giving ${opWords[p.threshold.op]} ${usd(p.threshold.amount)}.`:"Annual recorded giving must be positive.");
  }
  lines.push("Current-field filters (every group below must hold):");
  if(!p.groups.length)lines.push("No additional current-field filters.");
  p.groups.forEach((g,i)=>{if(i)lines.push("AND");lines.push("("+g.filters.map(f=>`${labels[f.field]} ${opWords[f.op]}${f.op==="known"||f.op==="unknown"?"":` ${typeof f.value==="number"&&f.field!=="cptid"?new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(f.value):JSON.stringify(f.value)}`}`).join(g.mode==="and"?" AND ":" OR ")+")");});
  if(p.groups.some(g=>g.filters.some(f=>f.field==="capacityMin")))lines.push("Giving capacity uses conservative recorded range lower bounds, not personal wealth. Numeric comparisons exclude unknown capacity.");
  lines.push(`Output: ${p.output==="count"?"full matching count":p.output==="both"?"full matching count and prospect rows":"prospect rows and full matching count"}; at most ${p.limit} rows starting at offset ${p.offset}.`);
  if(p.operation!=="periodGiving")lines.push(`Displayed fields: ${p.fields.map(f=>labels[f]).join(", ")}.`);
  else lines.push("Displayed fields: prospect name, CPTID, cumulative recorded period giving.");
  lines.push(`Sort: ${p.sort.length?p.sort.map(s=>`${s.field==="periodTotal"?"Cumulative recorded period giving":labels[s.field as Field]} ${s.direction==="asc"?"ascending":"descending"}`).join(", "):"Name ascending (default)"}.`,
    "Confirm runs this exact query against fresh authorized dashboard data. Results may change; no records, gifts or assignments will change.");
  const text=lines.join("\n");
  return text.length<=7000?text:null;
}
