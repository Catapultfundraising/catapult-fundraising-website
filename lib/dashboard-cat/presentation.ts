/** Display words only. Never parse these strings back into a query or token. */
import type { ReadPlan } from "./semantic";
type Field = ReadPlan["fields"][number];
type Filter = ReadPlan["groups"][number]["filters"][number];
const labels: Record<Field,string> = {
  cptid:"CPTID", name:"the name", status:"status", solicitor:"primary solicitor",
  solicitor2:"secondary solicitor", assigned:"an assigned solicitor",
  assignmentReview:"assignment review", capacity:"recorded giving capacity",
  capacityMin:"recorded giving capacity", lifetime:"lifetime recorded giving",
  largest:"a largest recorded gift", city:"city", kind:"record type",
  last:"last gift date", notes:"saved notes", campaignPledged:"campaign pledges",
  campaignReceived:"campaign cash received",
};
export const displayMoney = (n:number) => n.toLocaleString("en-US", {
  style:"currency", currency:"USD", minimumFractionDigits:0, maximumFractionDigits:2,
});
const monetary = new Set<Field>(["capacityMin","lifetime","largest","campaignPledged","campaignReceived"]);
function condition(f:Filter):string {
  const label=labels[f.field];
  if(f.field==="assigned" && f.op==="eq") return f.value ? "an assigned primary or secondary solicitor" : "no assigned solicitor";
  if(f.field==="capacityMin" && (f.op==="known" || f.op==="unknown"))
    return f.op==="known" ? "a usable giving-capacity rating" : "no usable giving-capacity rating";
  if(f.op==="known")return `a recorded value for ${label}`;
  if(f.op==="unknown")return `no recorded value for ${label}`;
  const value=typeof f.value==="number" ? (monetary.has(f.field)?displayMoney(f.value):String(f.value)) :
    typeof f.value==="boolean" ? (f.value?"yes":"no") : JSON.stringify(String(f.value));
  if(f.op==="contains")return `${label} containing the literal text ${value}`;
  if(typeof f.value==="number"){
    const comparison=({eq:`exactly ${value}`,gt:`more than ${value}`,gte:`${value} or more`,lt:`less than ${value}`,lte:`${value} or less`} as const)[f.op];
    return `${label} of ${comparison}`;
  }
  return `${label} exactly ${value}`;
}
/** Groups are combined with AND; preserve nested OR explicitly in readable prose. */
export function selectionWords(groups:ReadPlan["groups"]):string {
  return groups.map(g=>{
    const words=g.filters.map(condition);
    return g.mode==="or" && words.length>1 ? `(either ${words.join(" or ")})` : words.join(" and ");
  }).join(" and ");
}
