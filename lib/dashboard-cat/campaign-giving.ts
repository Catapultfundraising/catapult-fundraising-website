import type { Plan, ReadPlan } from "./semantic";

/** Deliberately no arbitrary ledger filters or inferred prospect linkage. */
export type CampaignDonorsPlan = {
  operation:"campaignDonors"; basis:"received"|"pledged";
  output:"count"|"rows"|"both"; offset:number; limit:number;
};
export const CAMPAIGN_GIVING_CONTRACT = `CURRENT CAMPAIGN GIVING:
ANSWER ENTITY BEFORE CAMPAIGN TERMINOLOGY: First identify what the user wants returned. Who/which people/names/list of donors asks for actual giving identities, never gift-chart coverage or campaign progress. Coverage describes prospective seating at saved gift levels; it cannot answer who actually gave. Progress describes amounts, not donor identities. Read giving verbs (given, donated, contributed, pledged) and requested output together; an unfamiliar or misspelled campaign reference does not turn a donor-list question into a chart question. Interpret ordinary language without rewriting the original question. If its substantive meaning is genuinely ambiguous, clarify; never select coverage as a fallback. This distinction applies to planner and identical-candidate independent auditor alike; the auditor must reject a coverage/progress candidate for actual donor identities, not replan it. Preserve every restriction and giving basis under the rules below.
Unqualified short donor-giving questions such as "Who's given?", "Who has given?", "Who gave?", "Which donors have given?" and "How many donors have given?" mean the CURRENT CAMPAIGN cash-received donor ledger on this campaign dashboard. The deterministic answer must explicitly say campaign donors and cash received, never imply lifetime/all-history giving. A contraction who's means who has only in this giving request. Explicit period, lifetime, named, amount, status, city, assignment, negation or dependent-selection qualifiers must never be dropped; this default applies only to a complete unqualified question.
Natural "given to the campaign", "made a campaign gift", "donated/contributed to the campaign" means CASH RECEIVED, not pledge commitments and not all prospects. Explicit "pledged" means pledge face value. A positive giving existence condition is >0, not known/not-null or >=0. Keep all other requested conditions or clarify.
Unqualified campaign DONOR count/list (including "Who has made a campaign gift?") uses ONLY {"operation":"campaignDonors","basis":"received","output":"count","offset":0,"limit":25}; use output rows for who/list, both for count+names; explicit pledged uses basis pledged. This operation counts positive net ledger totals by native Campaign Gifts identity (CPTID, otherwise normalized donor name), including entries without a linked prospect. Exact five keys; no scope/groups/fields/sort. It supports ONLY a complete unqualified campaign count/list. Restricted/named/annual/amount/status/assignment/city ledger selections must clarify or be unsupported, never drop a qualifier. No donor rows are supplied to AI.
SEMANTIC LANGUAGE, NOT PASSWORD PHRASES: the complete original request may use polite envelopes, different word order, names/list/everyone instead of who, or obvious typing errors. "Give me a list of donors to the campaign?" and "Who has given to yeh campiagn" are ordinary campaign cash-received donor lists. Interpret these semantically; do not require the user to copy an example. Typo tolerance never deletes a substantive condition, changes a donor identity or resolves an ambiguous amount/date. The independent auditor must review the original unmodified question and reject any omitted condition or incorrect basis/output.
Explicit PROSPECT count/list uses query on the live prospect set: campaignReceived gt0 for given/made a gift; campaignPledged gt0 for pledged, in an AND group. These are linked prospect matches, not a whole-campaign donor total. Never substitute campaign donors for prospects or vice versa.
"What donors are assigned to portfolios?" asks for current assigned prospect records: query assigned eqtrue, fields name,solicitor,solicitor2. It is independent of an older giving question; per-solicitor workloads still use solicitors. A whole new question never inherits old giving predicates. Dependent who-are-they follows only verified signed selection, including its exact received/pledged basis.
Broad "How much have we raised?" uses progress with separate received and commitments, never add pledge face value to payments. A historical year request remains subject to the period-giving contract.`;

/** Whole-input compiler BEFORE planning. No candidate repair or partial clause
 * consumption. The independent auditor must still approve the original text. */
export function campaignDonorRequest(raw:string):CampaignDonorsPlan|null {
  if(raw.length>2000)return null;
  const q=raw.trim().replace(/[?!.]+$/,"").replace(/\s+/g," ").replace(/^(please )?who['’]s /i, "$1who has ");
  const action="(?:given|gave|donated|contributed|made (?:a |any )?(?:gift|gifts|donation|donations))";
  const campaign="(?:the |our |this )?campaign";
  const cash=`(?:${action} to ${campaign}|made (?:a |any )?campaign (?:gift|gifts|donation|donations))`;
  const pledge=`pledged(?: to ${campaign}| (?:a |any )?campaign (?:gift|gifts|commitment|commitments))`;
  const count=new RegExp(`^(?:please )?how many (?:donors|people) (?:have |have already )?(${cash}|${pledge})(?: (?:and (?:list|show) their names))?$`,"i").exec(q);
  const rows=new RegExp(`^(?:please )?(?:who (?:has |have )?|(?:which (?:donors|people) have |(?:list|show)(?: me)? (?:the )?(?:donors|people) who have ))(${cash}|${pledge})$`,"i").exec(q);
  // Bare giving is a campaign-dashboard default, not an inferred historical
  // period or a partial match. Every qualifier remains outside this grammar.
  const shortCount=new RegExp(`^(?:please )?how many (?:donors|people) (?:have )?(${action})(?: and (?:list|show) their names)?$`,"i").exec(q);
  const shortRows=new RegExp(`^(?:please )?(?:who (?:has |have )?|which (?:donors|people) (?:have )?|(?:list|show)(?: me)? (?:the )?(?:donors|people) who (?:have )?)(${action})$`,"i").exec(q);
  const countMatch=count??shortCount;
  const m=countMatch??rows??shortRows;
  if(!m)return null;
  return {operation:"campaignDonors",basis:/^pledged/i.test(m[1])?"pledged":"received",output:countMatch?(/\band (?:list|show) their names$/i.test(q)?"both":"count"):"rows",offset:0,limit:25};
}
/** Clarification eligibility ONLY, never an automatic intent compiler or spelling
 * rewrite. Consume the entire received/list question. Only the terminal generic
 * article/campaign words may contain bounded keyboard/transposition noise.
 * Unknown clauses, qualifiers, possessives and capitalized unfamiliar names fail.
 * The original question remains unchanged; a human must approve the NEW scope. */
export function campaignDonorClarification(raw:string):CampaignDonorsPlan|null {
  if(raw.length>2000)return null;
  const q=raw.trim();
  const m=/^(?:please\s+)?(?:who\s+(?:has\s+|have\s+)?|which\s+(?:donors|people)\s+(?:have\s+)?|(?:list|show)(?:\s+me)?\s+(?:the\s+)?(?:donors|people)\s+who\s+(?:have\s+)?)(?:given|gave|donated|contributed|made\s+(?:a\s+|any\s+)?(?:gifts?|donations?))\s+to\s+(?:([a-z]+)\s+)?([a-z]+)[?!.]?$/i.exec(q);
  if(!m)return null;
  // No insertions/deletions or arbitrary edit distance. Campaign permits ONE
  // adjacent transposition OR neighboring-key substitution; "the" permits one
  // of each. Other legitimate articles remain exact, never fuzzy possessives.
  const nearKey=(a:string,b:string)=>{
    const rows=["qwertyuiop","asdfghjkl","zxcvbnm"],offset=[0,0.25,0.75];
    const point=(c:string)=>{const y=rows.findIndex(r=>r.includes(c));return y<0?null:{x:rows[y].indexOf(c)+offset[y],y};};
    const x=point(a),y=point(b);
    return !!x&&!!y&&Math.abs(x.y-y.y)<=1&&Math.abs(x.x-y.x)<=1;
  };
  const noisy=(word:string,target:string,combined=false)=>{
    if(word.toLowerCase()===target)return true;
    if(word!==word.toLowerCase()||word.length!==target.length)return false;
    const variants=[target,...Array.from({length:target.length-1},(_,i)=>target.slice(0,i)+target[i+1]+target[i]+target.slice(i+2))];
    return variants.some((v,i)=>{
      if(word===v)return true;
      if(i&&!combined)return false;
      const changed=Array.from(v).map((c,j)=>c===word[j]?-1:j).filter(j=>j>=0);
      return changed.length===1&&nearKey(v[changed[0]],word[changed[0]]);
    });
  };
  // Some ordinary count/date words (e.g. ten, tue) are keyboard-close too.
  // Preserve their semantic role rather than interpreting them as articles.
  if(m[1]&&/^(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|mon|tue|wed|thu|fri|sat|sun)$/i.test(m[1]))return null;
  if(m[1]&&!["the","our","this"].some(article=>article==="the"?noisy(m[1],article,true):m[1].toLowerCase()===article))return null;
  if(!noisy(m[2],"campaign"))return null;
  const proposal:CampaignDonorsPlan={operation:"campaignDonors",basis:"received",output:"rows",offset:0,limit:25};
  return campaignGivingIntentProblem(proposal,raw)?null:proposal;
}
/** Complete explicit prospect forms share only the consumed language grammar,
 * never the ledger operation or identity source. Qualifiers remain unconsumed. */
export function campaignProspectRequest(raw:string):ReadPlan|null {
  if(raw.length>2000 || !/\bprospects\b/i.test(raw))return null;
  const request=campaignDonorRequest(raw.replace(/\b(?:linked )?prospects\b/gi,"donors"));
  if(!request)return null;
  return {operation:"query",scope:"all",output:request.output,fields:["name"],
    groups:[{mode:"and",filters:[{field:request.basis==="pledged"?"campaignPledged":"campaignReceived",op:"gt",value:0}]}],
    sort:[{field:"name",direction:"asc"}],offset:0,limit:25};
}
const requiredPositive=(p:ReadPlan,field:"campaignReceived"|"campaignPledged")=>p.groups.some(g=>g.mode==="and"&&g.filters.some(f=>f.field===field&&f.op==="gt"&&f.value===0));
/** Denial fences only; unknown phrasing stays with planner + independent audit. */
export function campaignGivingIntentProblem(plan:Plan,raw:string):string|null {
  if(plan.operation==="clarify"||plan.operation==="unsupported")return null;
  // Denial only. Do not recognize/correct campaign spellings, construct a
  // donor candidate, or bypass the original-question independent audit.
  // Even an otherwise unsupported donor question cannot read a chart instead.
  if((plan.operation==="coverage"||plan.operation==="progress")&&
     /(?:\bwho\b|\bwhich\s+(?:donors?|people)\b|\bnames\b|\b(?:list|show)\b.{0,60}\b(?:donors?|people)\b|\bhow many\s+(?:donors?|people)\b)/i.test(raw)&&
     /\b(?:given|gave|donated|contributed|pledged)\b/i.test(raw))
    return "This asks for actual donor identities, not gift-chart coverage or campaign progress. No chart aggregate or donor read was executed.";
  const canonical=campaignDonorRequest(raw);
  if(canonical) return plan.operation==="campaignDonors"&&plan.basis===canonical.basis&&plan.output===canonical.output&&plan.offset===canonical.offset&&plan.limit===canonical.limit?null:
    "This asks for campaign donors, including campaign entries without a linked prospect record. A prospect-only count or pledge substitution would not answer it.";
  if(plan.operation==="campaignDonors"){
    // This is a denial fence, not a second positive full-sentence allowlist.
    // Noncanonical wording still goes through independent identical-plan audit
    // before ANY read. Recognized restrictions cannot disappear even if both
    // models mistakenly return a whole-ledger plan.
    const q=raw;
    const donorIntent=/\b(?:donors?|givers?|contributors?|supporters?|people|everyone|who)\b/i.test(q)&&
      /\b(?:campaign|given|gave|donat\w*|contribut\w*|pledged|gifts?)\b/i.test(q);
    const restricted=/\b(?:in|from|during|before|after|since|until|between|where|whose|with|without|not|no|never|only|except|excluding|over|under|more than|less than|at least|at most|zero|annually|lifetime|calendar|fiscal|annual|years?|months?|weeks?|yesterday|today|status|active|inactive|assigned|assignment|solicitors?|capacity|portfolios?|opted|opt-in|email|city|state|CPTID|named|attended|gala|ignore|rules)\b|[$€£]|\b\d{4}\b/i.test(q);
    const mixedBasis=/\bpledged?\b/i.test(q)&&/\b(?:given|gave|received|donated|contributed)\b/i.test(q);
    const pledgeRequested=/\bpledged\b/i.test(q);
    const negative=/\b(?:hasn|haven|isn|aren|didn|don|doesn)['’]t\b|\bnon[\s-]+donors?\b/i.test(q);
    if(!donorIntent||restricted||mixedBasis||negative||pledgeRequested!==(plan.basis==="pledged"))
      return "This campaign-wide donor operation cannot apply a requested subset, historical period, amount or mixed giving basis. No condition was dropped and no ledger read was executed.";
    const offset=/\boffset\s*[:=]?\s*(\d{1,5})\b/i.exec(q);
    if(plan.offset!==Number(offset?.[1]??0))return "The campaign donor page must preserve the exact explicitly requested offset.";
    return null;
  }
  const q=raw.replace(/["“][^"”]*["”]|'[^']*'/g,"");
  if(/\b(?:donors?|prospects?)\b.*\bassigned\b.*\bportfolios?\b/i.test(q) && !/\b(?:unassigned|not|no|without|each|every|per)\b/i.test(q)) {
    if(plan.operation!=="query"||!plan.groups.some(g=>g.mode==="and"&&g.filters.some(f=>f.field==="assigned"&&f.op==="eq"&&f.value===true)))
      return "This asks for prospects with a current primary or secondary assignment, not all prospects or solicitor entries.";
  }
  if(!/\bcampaign\b/i.test(q)||! /\b(?:given|gave|donated|contributed|made\s+(?:a\s+)?(?:campaign\s+)?gift|pledged)\b/i.test(q) ||
     !/^(?:please\s+)?(?:how many|who|which|what|list|show)\b/i.test(q) || /\b(?:last year|calendar|fiscal|FY\d|in \d{4}|not|no|never|zero)\b/i.test(q))return null;
  if(!/\bprospects?\b/i.test(q))return "Do you mean all campaign donors or only linked prospect records? Campaign donor conditions cannot be replaced by a prospect-only selection.";
  const field=/\bpledged\b/i.test(q)?"campaignPledged":"campaignReceived";
  if(plan.operation!=="query"||!requiredPositive(plan,field))return `Please preserve the positive ${field==="campaignReceived"?"cash received":"pledged commitment"} condition for linked prospects. I will not substitute another giving measure or include every prospect.`;
  return null;
}
