// Pure canonical identity projection. No guessed name splitting or source mutation.
export type ScreeningInput = { firstName: string; lastName: string; homeState: string;
  middleName?: string; homeStreetAddress?: string; homeCity?: string; homeZip?: string };
export function screeningSource(body: string, cptid: number) {
  const campaign = JSON.parse(body);
  if (!Number.isSafeInteger(cptid) || !Array.isArray(campaign.constituents)) throw Error("invalid-source");
  const matches = campaign.constituents.filter((c: {cptid?:number}) => c?.cptid === cptid);
  if (matches.length !== 1) throw Error("invalid-source");
  const person = matches[0], p = person.profile ?? {};
  if (person.excluded || typeof person.recordKey !== "string" || !person.recordKey ||
    typeof person.name !== "string") throw Error("invalid-source");
  const text = (v: unknown, max: number) => {
    if (v === undefined || v === "") return "";
    if (typeof v !== "string" || v.length > max || /[\u0000-\u001f\u007f]/.test(v)) throw Error("invalid-source");
    return v.trim();
  };
  const input: ScreeningInput = {firstName:text(p.first,35),lastName:text(p.last,35),homeState:text(person.state,2).toUpperCase()};
  if (!input.firstName || !input.lastName || !/^[A-Z]{2}$/.test(input.homeState)) throw Error("missing-identity");
  for (const [field, source, max] of [["middleName","middle",35],["homeStreetAddress","addr1",60],["homeCity","city",30]] as const) {
    const value=text(p[source],max);if(value)input[field]=value;
  }
  const zip = text(p.zip,10);
  if (zip && !/^\d{5}(?:-?\d{4})?$/.test(zip)) throw Error("invalid-source");
  if (zip) input.homeZip = zip.slice(0,5); // Provider projection only; original ZIP+4 stays in profile/source.
  const identity = JSON.stringify([cptid,person.recordKey,person.name,text(p.id,256),input]);
  return {campaign,person,input,identity,previousDs:JSON.stringify(person.ds ?? null)};
}

type ManualIdentity = { profile?: Record<string,string>; state?:string; identityOverrides?:Record<string,string>;
  identityHistory?:{profile:Record<string,string>;state:string}[] };
const equalIdentityPart=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
/** Existing history entries are expected preimages, not an invented audit log.
 * A correction must extend the server's exact prefix and start from its actual
 * current profile/state. Older ordinary saves retain current manual fields.
 * Equal history + equal overlay is a replay, never another history append. */
function preserveManualIdentity(old:ManualIdentity|undefined,person:ManualIdentity){
  if(!old?.identityOverrides&&!old?.identityHistory&&!person.identityOverrides&&!person.identityHistory)return;
  const dictionary=(v:unknown):v is Record<string,string>=>!!v&&typeof v==="object"&&!Array.isArray(v)&&Object.values(v).every(x=>typeof x==="string");
  const history=(v:unknown):v is {profile:Record<string,string>;state:string}[]=>Array.isArray(v)&&v.every(x=>x&&dictionary(x.profile)&&typeof x.state==="string");
  const current=old?.identityHistory??[],next=person.identityHistory??[],prior=old?.identityOverrides??{},patch=person.identityOverrides??{};
  const limits:Record<string,number>={first:35,middle:35,last:35,addr1:60,addr2:60,city:30,state:2,zip:10};
  if(!history(current)||!history(next)||!dictionary(prior)||!dictionary(patch)||
    Object.entries(patch).some(([key,v])=>limits[key]===undefined||v.length>limits[key]||/[\u0000-\u001f\u007f]/.test(v)))
    throw Error("identity-edit-conflict");
  let acceptNew=!old;
  const noIncomingMetadata=person.identityOverrides===undefined&&person.identityHistory===undefined;
  if(old&&!noIncomingMetadata){
    const common=Math.min(current.length,next.length);
    if(!equalIdentityPart(current.slice(0,common),next.slice(0,common)))throw Error("identity-edit-conflict");
    if(next.length>current.length){
      const expected=next[current.length];
      if(!equalIdentityPart(expected,{profile:old.profile??{},state:old.state??""})||!Object.keys(patch).length)throw Error("identity-edit-conflict");
      acceptNew=true;
    }else if(next.length<current.length){
      // A genuine older replay targets the effective identity retained as the
      // next historical preimage. A different target from that old form is a
      // stale new correction, not a successful no-op.
      const known=current[next.length];
      if(Object.entries(patch).some(([key,value])=>value!==(key==="state"?known.state:known.profile[key]??"")))throw Error("identity-edit-conflict");
    }else if(next.length===current.length&&!equalIdentityPart(prior,patch)){
      // Same preimage, different target: another writer already corrected it.
      throw Error("identity-edit-conflict");
    }
  }
  const overlay=acceptNew?{...prior,...patch}:prior;
  person.identityOverrides=structuredClone(overlay);
  person.identityHistory=structuredClone(acceptNew?next:current);
  person.profile={...person.profile,...overlay};
  if(overlay.state!==undefined)person.state=overlay.state;
}

/** Ordinary campaign saves cannot create, mutate or revert server-reviewed
 * evidence. Source changes retain evidence as review-only, never silently
 * promote it again when an old browser payload arrives. */
export function preserveReviewedScreening(currentBody: string | null, incomingBody: string): string {
  const decoded=(raw:string|null)=>{try{return raw===null?null:JSON.parse(raw);}catch{return null;}};
  const current=decoded(currentBody),incoming=decoded(incomingBody);
  const sources = Array.isArray(current?.sourceImports) ? current.sourceImports : [];
  const manualPeople=(Array.isArray(current?.constituents)?current.constituents:[]).filter((c:ManualIdentity)=>c?.identityOverrides||c?.identityHistory?.length);
  const protectedPeople=(Array.isArray(current?.constituents)?current.constituents:[]).filter((c:{ds?:{provenance?:{requestId?:string}}})=>c?.ds?.provenance?.requestId);
  // CampaignAccess historically accepts opaque bodies; preserve that unrelated
  // contract when no server-reviewed JSON evidence exists. Never let an opaque,
  // scalar or missing-people payload erase already protected evidence.
  if(!incoming||typeof incoming!=="object"||!Array.isArray(incoming.constituents)){
    if(protectedPeople.length || sources.length || manualPeople.length)throw Error("server-managed-screening");
    return incomingBody;
  }
  // Original files are append-only through ordinary saves. A stale tab must not
  // erase a newer source snapshot. No public projection uses this private field.
  if (sources.length || incoming.sourceImports !== undefined) {
    if (incoming.sourceImports !== undefined && !Array.isArray(incoming.sourceImports)) throw Error("invalid-source-history");
    const combined=[...sources];
    for (const source of incoming.sourceImports ?? []) if (!combined.some(old=>JSON.stringify(old)===JSON.stringify(source))) combined.push(source);
    incoming.sourceImports=combined;
    if(new TextEncoder().encode(JSON.stringify(incoming)).length>3_500_000)throw Error("source-history-too-large");
  }
  for(const old of protectedPeople){
    const matches=incoming.constituents?.filter((c:{cptid?:number})=>c?.cptid===old.cptid);
    if(!Array.isArray(matches)||matches.length!==1||matches[0].recordKey!==old.recordKey)throw Error("server-managed-screening");
  }
  for(const old of manualPeople){
    const matches=incoming.constituents.filter((c:{cptid?:number})=>c?.cptid===old.cptid);
    if(matches.length!==1||matches[0].recordKey!==old.recordKey)throw Error("identity-edit-conflict");
  }
  for(const person of incoming.constituents){
    const old=current?.constituents?.find((c:{cptid?:number})=>c?.cptid===person?.cptid);
    preserveManualIdentity(old,person);
    if(old?.ds?.provenance?.requestId){
      person.ds=structuredClone(old.ds);
      let same=false;try{same=screeningSource(JSON.stringify(incoming),person.cptid).identity===old.ds.provenance.identity;}catch{}
      if(!same||old.ds.confidence!=="high")person.ds.confidence="review";
    }else if(person?.ds?.provenance)throw Error("server-managed-screening");
  }
  const result=JSON.stringify(incoming);
  if((sources.length||manualPeople.length||incoming.constituents.some((c:ManualIdentity)=>c?.identityHistory?.length))&&new TextEncoder().encode(result).length>3_500_000)throw Error("source-history-too-large");
  return result;
}
