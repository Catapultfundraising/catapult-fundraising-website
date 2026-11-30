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

/** Ordinary campaign saves cannot create, mutate or revert server-reviewed
 * evidence. Source changes retain evidence as review-only, never silently
 * promote it again when an old browser payload arrives. */
export function preserveReviewedScreening(currentBody: string | null, incomingBody: string): string {
  const decoded=(raw:string|null)=>{try{return raw===null?null:JSON.parse(raw);}catch{return null;}};
  const current=decoded(currentBody),incoming=decoded(incomingBody);
  const sources = Array.isArray(current?.sourceImports) ? current.sourceImports : [];
  const protectedPeople=(Array.isArray(current?.constituents)?current.constituents:[]).filter((c:{ds?:{provenance?:{requestId?:string}}})=>c?.ds?.provenance?.requestId);
  // CampaignAccess historically accepts opaque bodies; preserve that unrelated
  // contract when no server-reviewed JSON evidence exists. Never let an opaque,
  // scalar or missing-people payload erase already protected evidence.
  if(!incoming||typeof incoming!=="object"||!Array.isArray(incoming.constituents)){
    if(protectedPeople.length || sources.length)throw Error("server-managed-screening");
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
  for(const person of incoming.constituents){
    const old=current?.constituents?.find((c:{cptid?:number})=>c?.cptid===person?.cptid);
    if(old?.ds?.provenance?.requestId){
      person.ds=structuredClone(old.ds);
      let same=false;try{same=screeningSource(JSON.stringify(incoming),person.cptid).identity===old.ds.provenance.identity;}catch{}
      if(!same||old.ds.confidence!=="high")person.ds.confidence="review";
    }else if(person?.ds?.provenance)throw Error("server-managed-screening");
  }
  return JSON.stringify(incoming);
}
