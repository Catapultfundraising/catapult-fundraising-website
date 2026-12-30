import { test } from "node:test";
import assert from "node:assert/strict";
import {createScreeningTransport,screeningSummary,ScreeningTransportError} from "./screening-transport.server";
const id="A1234567890123456789",input={firstName:"Fictional",lastName:"Example",homeState:"NV"};
const fixture={status:200,individual:{DS_Rating:"DS1-2",EstimatedCapacity:"250000",RealEstate:[{CurrentOwnerName:"Fictional Example"}]}};
const fetcher=(fn:(u:URL,init?:RequestInit)=>Promise<Response>)=>fn as typeof fetch;
const stage=(name:string)=>(e:unknown)=>e instanceof ScreeningTransportError&&e.stage===name;
test("screening disabled by default: no read or paid wire call",async()=>{
 let calls=0;const t=createScreeningTransport({fetcher:fetcher(async()=>{calls++;throw Error("never")})});
 await assert.rejects(t.readStored(id),stage("disabled"));await assert.rejects(t.submit(id,input),stage("disabled"));assert.equal(calls,0);
});
test("read enabled is not paid approval; disabled paid path makes zero requests",async()=>{
 let calls=0;const t=createScreeningTransport({enabled:true,apiKey:"fictional-key",fetcher:fetcher(async()=>{calls++;return new Response("",{status:404})})});
 assert.equal(await t.readStored(id),null);await assert.rejects(t.submit(id,input),stage("paid-not-approved"));assert.equal(calls,1);
});
test("actual v2.1 protocol wire is server-only, bounded, no-store/manual redirect and review-required",async()=>{
 const seen:{url:URL;init?:RequestInit}[]=[];
 const t=createScreeningTransport({enabled:true,allowPaidSubmission:true,apiKey:"fictional-key",fetcher:fetcher(async(url,init)=>{seen.push({url,init});return Response.json(fixture)})});
 const read=await t.readStored(id),submitted=await t.submit(id,input);
 assert.equal(seen[0].url.pathname,"/v2/fetch");assert.equal(seen[0].url.searchParams.get("clientId"),id);
 const p=seen[1].url.searchParams;assert.equal(seen[1].url.pathname,"/v2.1/");assert.equal(p.get("clientID"),id);assert.equal(p.get("Store"),"1");assert.equal(p.get("Detail"),"1");assert.equal(p.get("Mode"),"JSON");
 for(const r of seen){assert.equal(r.init?.redirect,"manual");assert.equal(r.init?.cache,"no-store");assert.equal(r.init?.referrerPolicy,"no-referrer");}
 assert.deepEqual(read,submitted);assert.equal(read?.identityReview,"required");assert.equal(read?.capacityHorizonYears,5);assert.equal(read?.estimatedCapacity,250000);assert.equal(read?.hasDetailedRecords,true);
 assert.equal(read?.identityEvidence[0].name,"Fictional Example");assert.ok(!JSON.stringify(read).includes("fictional-key"));
});
test("redirect/timeout are ambiguous: never retry or expose URL/key/input",async()=>{
 for(const mode of ["redirect","throw"]){let calls=0;const t=createScreeningTransport({enabled:true,allowPaidSubmission:true,apiKey:"fictional-key",fetcher:fetcher(async()=>{calls++;if(mode==="throw")throw Error("https://data.donorlead.net/?key=fictional-key&firstName=Fictional");return new Response("",{status:302,headers:{location:"https://example.invalid/"}})})});
  await assert.rejects(t.submit(id,input),e=>{assert.doesNotMatch(String(e),/fictional-key|firstName|https:/);return e instanceof ScreeningTransportError;});assert.equal(calls,1);
 }
});
test("invalid identity fields/client IDs refused without provider requests",async()=>{
 let calls=0;const t=createScreeningTransport({enabled:true,allowPaidSubmission:true,apiKey:"fictional-key",fetcher:fetcher(async()=>{calls++;return Response.json(fixture)})});
 for(const bad of [{...input,firstName:""},{...input,homeState:"Nevada"},{...input,lastName:"x".repeat(36)},{...input,unexpected:"x"}])assert.throws(()=>t.submit(id,bad),stage("invalid-input"));
 assert.throws(()=>t.readStored("client-donor-name"),stage("invalid-input"));assert.equal(calls,0);
});
test("malformed/oversized/error vendor payloads fail closed; no identity confidence inferred",async()=>{
 for(const make of [()=>new Response("not json"),()=>Response.json({status:401,individual:{}}),()=>new Response("x".repeat(2000001))]){
  const t=createScreeningTransport({enabled:true,apiKey:"fictional-key",fetcher:fetcher(async()=>make())});await assert.rejects(t.readStored(id),e=>e instanceof ScreeningTransportError);
 }
 assert.equal(screeningSummary({status:200,individual:{EstimatedCapacity:"malformed"}}).estimatedCapacity,null);
 assert.equal(screeningSummary({status:200,individual:{}}).identityReview,"required");
});
test("ordinary hyphens are valid; every C0 control is refused before transport",async()=>{
 let calls=0;
 const t=createScreeningTransport({enabled:true,allowPaidSubmission:true,apiKey:"fictional-key",
   fetcher:fetcher(async()=>{calls++;return Response.json(fixture)})});
 await t.submit(id,{...input,firstName:"Fictional-Anne",lastName:"Example-Smith",homeStreetAddress:"123 Fictional-Only Way"});
 assert.equal(calls,1,"ordinary hyphenated identity fields must reach fictional wire");
 for(let code=0;code<32;code++){
   const c=String.fromCharCode(code);
   for(const field of ["firstName","lastName","homeStreetAddress"] as const)
     assert.throws(()=>t.submit(id,{...input,[field]:`Fictional${c}Example`}),stage("invalid-input"));
 }
 assert.equal(calls,1,"NUL/CR/LF and all other C0 controls must make zero extra requests");
});
