/** Private document wire contract. No source text or private manifest ships here. */
import type { PortalClient } from "@/lib/portal-v2/clients";
export type DocumentKind = "case"|"faq"|"meeting";
export type DocumentPlan = {operation:"documents";task:"answer"|"draft";sourceKinds:DocumentKind[];meetingDates:null|{from:string;to:string}};
export type SourceReference = {title:string;version:string;checkedAt:string;status:string};
export function sourceReferences(x:unknown):x is SourceReference[]{
 return Array.isArray(x)&&x.length<=6&&x.every(s=>isObject(s)&&exact(s,["title","version","checkedAt","status"])&&cleanText(s.title,240)&&cleanText(s.version,160)&&iso(s.checkedAt)&&typeof s.status==="string"&&["final_labeled","draft","working","reviewed_note"].includes(s.status));
}
export type Chunk = {id:string;locator:string;text:string};
export type DocumentSnapshot = {client:PortalClient;generation:string;sourceId:string;chunks:Chunk[]};
export type Source = {
 id:string;kind:DocumentKind;title:string;documentDate:string|null;label:"final_labeled"|"draft"|"working"|"reviewed_note";
 preferred:boolean;sourceSha256:string;payloadSha256:string;version:string;
 identity:{origin:"sharepoint";driveId:string;itemId:string;ancestry:string[];modifiedAt:string}|
 {origin:"granola";account:string;noteId:string;eventId:string;reviewedClient:PortalClient;modifiedAt:string};
};
export type SourceManifest = {client:PortalClient;generation:string;verifiedAt:string;warnings:string[];sources:Source[]};
export type SourcePointer = {client:PortalClient;generation:string;manifestSha256:string};
export const DOC_CLIENTS = ["jag","csnf","pvas","wcbhc","baq","imas"] as const;
export const MAX_MANIFEST = 100_000, MAX_DOCUMENT = 96_000;
export const isObject=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
export const exact=(x:Record<string,unknown>,keys:string[])=>Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export const cleanText=(x:unknown,n:number):x is string=>typeof x==="string"&&!!x.trim()&&x.length<=n&&!Array.from(x).some(c=>{const n=c.charCodeAt(0);return n<32&&![9,10,13].includes(n)||n===127||c.length===1&&n>=0xd800&&n<=0xdfff;});
export const id=(x:unknown):x is string=>typeof x==="string"&&x.trim()===x&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
export const sha=(x:unknown):x is string=>typeof x==="string"&&x.length===64&&/^[a-f0-9]{64}$/.test(x);
export const generation=(x:unknown):x is string=>typeof x==="string"&&x.length===36&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
export const client=(x:unknown):x is PortalClient=>typeof x==="string"&&(DOC_CLIENTS as readonly string[]).includes(x);
export const iso=(x:unknown):x is string=>typeof x==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
export const date=(x:unknown):x is string=>typeof x==="string"&&/^\d{4}-\d\d-\d\d$/.test(x)&&!x.startsWith("0000")&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
export function documentPlan(x:unknown):x is DocumentPlan{
 if(!isObject(x)||!exact(x,["operation","task","sourceKinds","meetingDates"])||x.operation!=="documents"||typeof x.task!=="string"||!["answer","draft"].includes(x.task)||
 !Array.isArray(x.sourceKinds)||!x.sourceKinds.length||x.sourceKinds.length>3||x.sourceKinds.some(k=>typeof k!=="string"||!["case","faq","meeting"].includes(k))||new Set(x.sourceKinds).size!==x.sourceKinds.length)return false;
 return x.meetingDates===null||x.sourceKinds.includes("meeting")&&isObject(x.meetingDates)&&exact(x.meetingDates,["from","to"])&&date(x.meetingDates.from)&&date(x.meetingDates.to)&&x.meetingDates.from<=x.meetingDates.to;
}
/** Fully consumed source-free advice form. No trailing qualifier, named
 * campaign, recipient history or data predicate may enter this fast path.
 * This classifies advice only; it never authorizes a document/data read. */
export function genericAskVisitRequest(q:string):boolean{
 return /^(?:(?:can|could|would) you (?:please )?|please )?(?:give me|draft|write|prepare|suggest)(?: some)? talking points for an ask[ -]visit[?.!]?$/i.test(q.trim());
}
/** Campaign-specific drafting needs the active client's admitted evidence.
 * No client-name dictionary, source selection or assistant-text carry. */
export function campaignDocumentIntent(q:string):boolean{
 const draft=/\b(?:talking points?|ask[\s-]+visit scripts?|solicitation scripts?|appeal|letter|email|pitch)\b/i.test(q);
 const campaign=/\b(?:our|this|the)\s+(?:\S+\s+){0,4}campaign\b/i.test(q);
 const applying=/\b(?:connect|tailor|adapt|relate|apply|specific|write|draft|for|about)\b/i.test(q);
 const generic=/\b(?:generic|general|hypothetical|any campaign|a campaign)\b/i.test(q);
 return draft&&campaign&&applying&&!generic;
}
/** Denial-only source-intent fence. Does not select documents or execute a query.
 * Prevents explicitly named evidence being silently dropped into generic advice. */
export function documentIntentProblem(plan:{operation:string;sourceKinds?:DocumentKind[];meetingDates?:DocumentPlan["meetingDates"]},question:string,owner:PortalClient):string|null{
 const q=/\bnotes?\s+(?:containing|contains|mentioning)\b/i.test(question)?question.replace(/["“']([^"”']+)["”']/g,""):question;
 const named:DocumentKind[]=[];
 if(/\b(?:case (?:for support|statement|summary)|our (?:campaign )?case)\b/i.test(q))named.push("case");
 if(/\b(?:(?:campaign|our|saved|the)\s+FAQs?|FAQs?\s+(?:document|file))\b/i.test(q))named.push("faq");
 if(/\b(?:Granola|meeting (?:notes?|summar(?:y|ies)|minutes|decisions|transcripts?)|notes from (?:our |the )?meeting)\b/i.test(q))named.push("meeting");
 if(!named.length&&campaignDocumentIntent(q))named.push("case");
 const requested=/\b(?:based on|using|use|from|according to|read|summari[sz]e|draft|write|what .{0,40}(?:say|contain|in)|does our)\b/i.test(q);
 const explicit=campaignDocumentIntent(q)||requested&&(named.length>0||/\bSharePoint\b/i.test(q));
 if(explicit&&plan.operation!=="documents")return "This request explicitly needs own-client document evidence, but the proposed operation did not retrieve it. Please restate the source request; no generic template or data query was substituted.";
 if(plan.operation!=="documents")return null;
 const foreign=DOC_CLIENTS.find(c=>c!==owner&&new RegExp(`\\b${c}\\b`,"i").test(q));
 if(foreign)return "This dashboard can use only its own client's admitted documents, not another client's sources.";
 if(named.some(k=>!plan.sourceKinds?.includes(k)))return "The proposed document operation omitted an explicitly requested source type. No document read or unsourced completion was executed.";
 const dates=q.match(/\b[1-9]\d{3}-\d\d-\d\d\b/g);
 if(dates?.length===2&&(plan.meetingDates?.from!==dates[0]||plan.meetingDates?.to!==dates[1]))return "The proposed document operation did not preserve the explicit meeting date range. Please restate the exact range.";
 return null;
}
/** Technical root identities, not a corpus or delegated Microsoft ACL.
 * Import service attests exact connector-read ancestry; models/browser cannot. */
export const SOURCE_DRIVE="b!_z7tHbV0skaIz7xtBzvkt_2J8iRGi4NMrh2_-DZu6Q-EArO8O4ZLQoGQVhz97tMh";
export const SOURCE_ROOTS:Record<PortalClient,string>={
 jag:"01AY5622AMRZF4DY3TC5BLS2M2L3RNKKGP",csnf:"01AY5622AH5773VGTULNFYMEVZ3ZUCSFJ7",
 pvas:"01AY5622BMDNQ3Q2FOCBDYRIW32JUSQWWL",wcbhc:"01AY5622HHILQSZAVHSZFKMWJBPZAN7VAU",
 baq:"01AY5622FSLAVAL57MAZE3M4J5SCAS4ZM6",imas:"01AY5622COLNXA72YAQFD3UKAPWUOTTIGK",
};
const ACCOUNTS=["granola","granola_2","granola_3","granola_5"];
export function parseManifest(x:unknown,owner:PortalClient):SourceManifest|null{
 if(!isObject(x)||!exact(x,["client","generation","verifiedAt","warnings","sources"])||x.client!==owner||!generation(x.generation)||!iso(x.verifiedAt)||
 !Array.isArray(x.warnings)||x.warnings.length>10||x.warnings.some(w=>!cleanText(w,240))||!Array.isArray(x.sources)||!x.sources.length||x.sources.length>50)return null;
 const ids=new Set<string>(),identities=new Set<string>(),preferred=new Set<string>();
 for(const s of x.sources){
  if(!isObject(s)||!exact(s,["id","kind","title","documentDate","label","preferred","sourceSha256","payloadSha256","version","identity"])||
  !id(s.id)||ids.has(s.id)||typeof s.kind!=="string"||!["case","faq","meeting"].includes(s.kind)||!cleanText(s.title,240)||!(s.documentDate===null||date(s.documentDate))||
  typeof s.label!=="string"||!["final_labeled","draft","working","reviewed_note"].includes(s.label)||typeof s.preferred!=="boolean"||
  !sha(s.sourceSha256)||!sha(s.payloadSha256)||!cleanText(s.version,160)||!isObject(s.identity)||!iso(s.identity.modifiedAt))return null;
  ids.add(s.id);
  if(s.preferred){if(s.kind==="meeting"||s.label==="draft"||preferred.has(s.kind))return null;preferred.add(s.kind);}
  const a=s.identity;
  if(a.origin==="sharepoint"){
   if(s.kind==="meeting"||!exact(a,["origin","driveId","itemId","ancestry","modifiedAt"])||a.driveId!==SOURCE_DRIVE||!id(a.itemId)||
   !Array.isArray(a.ancestry)||!a.ancestry.length||a.ancestry.length>20||a.ancestry.some(z=>!id(z))||new Set(a.ancestry).size!==a.ancestry.length||
   !a.ancestry.includes(SOURCE_ROOTS[owner])||Object.entries(SOURCE_ROOTS).some(([c,r])=>c!==owner&&(a.ancestry as string[]).includes(r)))return null;
  }else if(a.origin==="granola"){
   if(s.kind!=="meeting"||s.label!=="reviewed_note"||!exact(a,["origin","account","noteId","eventId","reviewedClient","modifiedAt"])||
   typeof a.account!=="string"||!ACCOUNTS.includes(a.account)||!id(a.noteId)||!id(a.eventId)||a.reviewedClient!==owner||!date(s.documentDate))return null;
  }else return null;
  const identity=JSON.stringify(a.origin==="sharepoint"?[a.driveId,a.itemId]:[a.account,a.eventId]);
  if(identities.has(identity))return null;identities.add(identity);
 }
 return x as SourceManifest;
}
export function parseSnapshot(x:unknown,owner:PortalClient,gen:string,sourceId:string):DocumentSnapshot|null{
 if(!isObject(x)||!exact(x,["client","generation","sourceId","chunks"])||x.client!==owner||x.generation!==gen||x.sourceId!==sourceId||
 !Array.isArray(x.chunks)||!x.chunks.length||x.chunks.length>80)return null;
 const ids=new Set<string>();let total=0;
 for(const c of x.chunks){
  if(!isObject(c)||!exact(c,["id","locator","text"])||!id(c.id)||ids.has(c.id)||!cleanText(c.locator,120)||!cleanText(c.text,1800)||(total+=c.text.length)>60_000)return null;
  ids.add(c.id);
 }
 return x as DocumentSnapshot;
}
export function parsePointer(x:unknown,owner:PortalClient):SourcePointer|null{
 return isObject(x)&&exact(x,["client","generation","manifestSha256"])&&x.client===owner&&generation(x.generation)&&sha(x.manifestSha256)?x as SourcePointer:null;
}
export type GroundedDocument = {status:"grounded";paragraphs:{text:string;factIds:string[]}[];missing:[]}|{status:"insufficient";paragraphs:[];missing:string[]};
export type DocumentOutputIssue="internal_reference"|"field_saturation"|"incomplete_letter";
function visibleOutputIssue(x:Record<string,unknown>,ids:string[]):DocumentOutputIssue|null{
 const texts=[...(Array.isArray(x.paragraphs)?x.paragraphs.map(p=>isObject(p)?p.text:null):[]),...(Array.isArray(x.missing)?x.missing:[])].filter((s):s is string=>typeof s==="string");
 if(texts.some(s=>/e_[a-f0-9]{32}/i.test(s)||ids.some(id=>s.split(/[^A-Za-z0-9_-]+/).includes(id))))return "internal_reference";
 if(Array.isArray(x.paragraphs)&&x.paragraphs.some(p=>isObject(p)&&typeof p.text==="string"&&p.text.length===1200)||
 Array.isArray(x.missing)&&x.missing.some(s=>typeof s==="string"&&s.length===200))return "field_saturation";
 return null;
}
export function parseGrounded(text:string,ids:string[]):GroundedDocument|null{
 if(text.length>8000)return null;let x:unknown;try{x=JSON.parse(text);}catch{return null;}
 if(!isObject(x)||!exact(x,["status","paragraphs","missing"])||!Array.isArray(x.paragraphs)||!Array.isArray(x.missing))return null;
 if(JSON.stringify(x).length>8000)return null;
 if(visibleOutputIssue(x,ids))return null;
 if(x.status==="insufficient")return !x.paragraphs.length&&x.missing.length>0&&x.missing.length<=8&&x.missing.every(s=>cleanText(s,200))?x as GroundedDocument:null;
 if(x.status!=="grounded"||x.missing.length||!x.paragraphs.length||x.paragraphs.length>8)return null;
 return x.paragraphs.every(p=>isObject(p)&&exact(p,["text","factIds"])&&cleanText(p.text,1200)&&Array.isArray(p.factIds)&&p.factIds.length>0&&p.factIds.length<=12&&new Set(p.factIds).size===p.factIds.length&&p.factIds.every(f=>typeof f==="string"&&ids.includes(f)))?x as GroundedDocument:null;
}
/** Denial-only output checks, not factual proof or arbitrary prose rewriting. */
export function inspectDocumentOutput(text:string,ids:string[],invitation:boolean):{parsed:GroundedDocument|null;issue:DocumentOutputIssue|null}{
 if(text.length>8000)return {parsed:null,issue:null};
 let raw:unknown;try{raw=JSON.parse(text);}catch{return {parsed:null,issue:null};}
 if(isObject(raw)){const issue=visibleOutputIssue(raw,ids);if(issue)return {parsed:null,issue};}
 const parsed=parseGrounded(text,ids);
 if(!parsed||!invitation||parsed.status!=="grounded")return {parsed,issue:null};
 const all=parsed.paragraphs.map(p=>p.text).join("\n\n");
 const envelope=/^(?:Dear\s+\[Recipient\][,:]?|\[Date\]|\[Sender\]|Sincerely[,!]?|Best regards[,!]?|Kind regards[,!]?|Regards[,!]?)$/i;
 const body=parsed.paragraphs.map(p=>p.text).filter(s=>!s.split(/\n/).every(line=>!line.trim()||envelope.test(line.trim())));
 const incomplete=!["[Recipient]","[Sender]","[Date]"].every(s=>all.includes(s))||
 !/\[(?:Sender|Date)\]\s*$/.test(all)||!body.length||
 parsed.paragraphs.some(p=>/\n\s*\n/.test(p.text))||
 body.some(s=>!/[.!?]["'”’)]*\s*$/.test(s));
 return incomplete?{parsed:null,issue:"incomplete_letter"}:{parsed,issue:null};
}
