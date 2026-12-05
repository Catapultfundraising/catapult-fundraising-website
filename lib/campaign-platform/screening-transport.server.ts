import "server-only";
import type { ScreeningResult, IdentityEvidence } from "./screening-model";
// Unwired protocol adapter, deliberately disabled by default. No environment
// activation, credential provisioning, automatic screening or billing allowance.
// A durable campaign-bound queue/claim and explicit paid-operation approval must
// own calls before this adapter can become a usable screening feature.
export type ScreeningInput = {
  firstName: string; lastName: string; homeState: string;
  middleName?: string; homeStreetAddress?: string; homeCity?: string; homeZip?: string;
};
export type ScreeningSummary = ScreeningResult;
type Config = { enabled?: boolean; allowPaidSubmission?: boolean; apiKey?: string; fetcher?: typeof fetch };
type Stage = "disabled" | "paid-not-approved" | "invalid-input" | "transport" | "http" | "too-large" | "invalid-response";
export class ScreeningTransportError extends Error {
  constructor(public stage: Stage, public status?: number) { super(`Screening service: ${stage}`); }
}
const sections = ["RealEstate","Philanthropy","FEC","State","Airmen","Aircraft","DirStafVol","CoastGaurd","SEC","DBusa","OpenCorp","Foundation","NonProfit","Relationships"];
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const text = (x: unknown, max: number) => typeof x === "string" && x.length <= max && !/[\u0000-\u001f\u007f]/.test(x) ? x : "";
/** Vendor estimates are evidence for human review, never an accepted identity,
 * campaign willingness, approved ask or per-campaign entitlement. */
export function screeningSummary(raw: unknown): ScreeningSummary {
  if (!record(raw) || (raw.status !== 200 && raw.Status !== 200) || !record(raw.individual)) throw new ScreeningTransportError("invalid-response");
  const i = raw.individual;
  const capacity = typeof i.EstimatedCapacity === "number" ? i.EstimatedCapacity
    : typeof i.EstimatedCapacity === "string" && /^\d{1,15}(?:\.\d{1,2})?$/.test(i.EstimatedCapacity) ? Number(i.EstimatedCapacity) : null;
  const identityEvidence:IdentityEvidence[]=[];
  for(const [key,label,name,address,city,state] of [
    ["RealEstate","Real estate: tax mailing owner","CurrentOwnerName","CurrentOwnerStreetAddress","CurrentOwnerCity","CurrentOwnerState"],
    ["Philanthropy","Philanthropy: donor name only (recipient location omitted)","Donor_Name","","",""],
    ["Foundation","Foundation board: organization business address","PersonNm","Address","City","State"],
    ["NonProfit","Nonprofit board: organization business address","PersonNm","Address","City","State"],
  ]){
    const rows=Array.isArray(i[key])?i[key]:[];
    for(const row of rows.slice(0,6)){
      if(!record(row)||!text(row[name],300))continue;
      const quality=typeof row.QualityScore==="number"&&Number.isFinite(row.QualityScore)?String(row.QualityScore):text(row.QualityScore,40);
      identityEvidence.push({section:label,name:text(row[name],300),address:address?text(row[address],300):"",
        city:city?text(row[city],300):"",state:state?text(row[state],300):"",quality});
    }
  }
  return { source:"donorsearch", identityReview:"required", capacityHorizonYears:5,
    estimatedCapacity: capacity !== null && Number.isFinite(capacity) && capacity >= 0 && capacity<=Number.MAX_SAFE_INTEGER ? capacity : null,
    rating:text(i.DS_Rating,40),
    identityEvidence,
    hasDetailedRecords:sections.some(k => record(i[k]) && Object.keys(i[k]).length > 0 || Array.isArray(i[k]) && i[k].length > 0),
  };
}
export function createScreeningTransport(config: Config = {}) {
  const clientId = (id: string) => { if (!/^[a-zA-Z0-9]{20}$/.test(id)) throw new ScreeningTransportError("invalid-input"); return id; };
  const guard = () => { if (!config.enabled || !config.apiKey || config.apiKey.length > 200) throw new ScreeningTransportError("disabled"); };
  async function request(path: "/v2/fetch" | "/v2.1/", params: Record<string,string>, paid: boolean): Promise<ScreeningSummary | null> {
    guard();
    if (paid && !config.allowPaidSubmission) throw new ScreeningTransportError("paid-not-approved");
    const url = new URL(path,"https://data.donorlead.net");
    url.search = new URLSearchParams({key:config.apiKey!,...params}).toString();
    const controller = new AbortController(),timer = setTimeout(()=>controller.abort(),45000);
    try {
      const response = await (config.fetcher ?? fetch)(url,{method:"GET",redirect:"manual",cache:"no-store",signal:controller.signal,referrerPolicy:"no-referrer"});
      // Never follow a provider redirect with the credential-bearing URL.
      // A paid302 may already have created a record: caller must recover via
      // stored-profile read, not resend. This adapter never retries submission.
      if (response.status === 404 && !paid) return null;
      if (!response.ok) throw new ScreeningTransportError("http",response.status);
      const reader=response.body?.getReader();if(!reader)throw new ScreeningTransportError("invalid-response");
      let size=0;const chunks:Uint8Array[]=[];
      for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2000000){await reader.cancel();throw new ScreeningTransportError("too-large");}chunks.push(value);}
      const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
      let body:unknown;try{body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{throw new ScreeningTransportError("invalid-response");}
      return screeningSummary(body);
    } catch(e) { if(e instanceof ScreeningTransportError)throw e;throw new ScreeningTransportError("transport"); }
    finally {clearTimeout(timer);}
  }
  return {
    // Documented stored-profile fetch; no request here has been sent live.
    readStored: (id: string) => request("/v2/fetch",{clientId:clientId(id),Detail:"1"},false),
    // Billable operation. Not exposed by any current Launch route or UI.
    submit: (id: string,input: ScreeningInput) => {
      const limits:Record<string,number>={firstName:35,lastName:35,homeState:2,middleName:35,homeStreetAddress:60,homeCity:30,homeZip:5};
      if(!record(input)||Object.keys(input).some(k=>!(k in limits))||Object.entries(input).some(([k,v])=>typeof v!=="string"||v.length>limits[k]||/[\u0000-\u001f]/.test(v))||typeof input.firstName!=="string"||typeof input.lastName!=="string"||!input.firstName.trim()||!input.lastName.trim()||!/^[A-Z]{2}$/.test(input.homeState))throw new ScreeningTransportError("invalid-input");
      return request("/v2.1/",{clientID:clientId(id),...input,Store:"1",Mode:"JSON",Detail:"1",ProfileVersion:"2"},true);
    },
  };
}
