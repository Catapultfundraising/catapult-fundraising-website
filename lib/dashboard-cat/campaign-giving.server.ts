import "server-only";
import type { CampaignDonorsPlan } from "./campaign-giving";
import type { PortalGift } from "@/lib/portal-v2/clients";
import { recordedCents } from "./period-giving";
import { campaignDonorIdentity } from "@/lib/portal-v2/campaign-ledger";
import { moneyCents, centsMoney, usdExact } from "@/lib/portal-v2/pvas-financials";

/** Deterministic calculation from ONE effective state read; no provider sees it. */
export function renderCampaignDonors(plan:CampaignDonorsPlan,gifts:PortalGift[]):string {
  if(gifts.some(g=>g.amountExact!==undefined)&&!gifts.every(g=>typeof g.amountExact==="string"))throw Error("Incomplete exact campaign amounts");
  const donors=new Map<string,{name:string;cptid:number|null;cents:bigint}>();
  for(const g of gifts) {
    if(g.kind!==(plan.basis==="received"?"gift":"pledge"))continue;
    const key=campaignDonorIdentity(g),name=g.donor_name.trim();
    if(key==="n"||!name)throw Error("Campaign donor identity unavailable");
    let amount:bigint|null;
    if(g.amountExact!==undefined){
      if(!/^-?(?:0|[1-9]\d{0,15})\.\d{2}$/.test(g.amountExact))throw Error("Invalid campaign amount");
      amount=g.amountExact.startsWith("-")?-moneyCents(g.amountExact.slice(1)):moneyCents(g.amountExact);
    }else amount=recordedCents(g.amount);
    if(amount===null)throw Error("Invalid campaign amount");
    const entry=donors.get(key)??{name,cptid:g.cptid?Number(g.cptid):null,cents:BigInt(0)};
    entry.cents+=amount;donors.set(key,entry);
  }
  const rows=Array.from(donors.values()).filter(d=>d.cents>BigInt(0)).sort((a,b)=>a.name.localeCompare(b.name)||String(a.cptid??"").localeCompare(String(b.cptid??"")));
  const basis=plan.basis==="received"?"cash received":"pledged commitments";
  const prefix=`${rows.length} campaign donor${rows.length===1?" has":"s have"} positive net ${basis}.${rows.some(d=>d.cptid===null)?" This includes campaign entries without a prospect ID.":""}`;
  if(plan.output==="count")return prefix;
  const names=new Map<string,number>();for(const d of rows)names.set(d.name.toLowerCase(),(names.get(d.name.toLowerCase())??0)+1);
  const selected=rows.slice(plan.offset,plan.offset+plan.limit);
  const lines=selected.map(d=>`- ${d.name}${(names.get(d.name.toLowerCase())??0)>1?d.cptid?` (CPTID ${d.cptid})`:" (name-only campaign entry)":""}: ${usdExact(centsMoney(d.cents))}`);
  const answer=(n:number)=>`${prefix}\n\nShowing ${n} of ${rows.length} donors${plan.offset?`, starting at ${plan.offset+1}`:""}:\n\n${lines.slice(0,n).join("\n")||"No donors at this offset."}${n+plan.offset<rows.length?"\n\nUse Campaign Gifts for the complete ledger.":""}${Array.from(names.values()).some(n=>n>1)?"\n\nDifferent campaign donor identities can share a displayed name; they are counted separately.":""}`;
  let n=selected.length;while(n>0&&answer(n).length>7800)n--;return answer(n);
}
