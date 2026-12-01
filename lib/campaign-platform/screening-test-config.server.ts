import "server-only";
import type { Principal,CampaignRef } from "./access-model";
import type { ScreeningSqlTarget,ScreeningTestScope } from "./screening-test-policy";
export type StorageAcceptanceScope={version:1;syntheticOnly:true;actor:Principal;ref:CampaignRef;cptid:number;
 inputDigest:string;bodyDigest:string;target:ScreeningSqlTarget;issuedAt:number;expiresAt:number;websiteRelease:string;backendRelease:string};
/** Deliberate source gate. No environment/config/key is read to enable it.
 * A later reviewed server-only binding must supply approved paired release and
 * exact nonsecret scope after target/identity/tariff/provisioning acceptance.
 * Never accept either object, target or release from a browser request. */
export function reviewedScreeningTestScope():ScreeningTestScope|null{return null;}
export function reviewedStorageAcceptanceScope():StorageAcceptanceScope|null{return null;}
export function reviewedTestOperations(){return {allowSearch:false,allowRead:false};}
export function previewReleaseIdentity(){
 return {environment:process.env.VERCEL_ENV,branch:process.env.VERCEL_GIT_COMMIT_REF,release:process.env.VERCEL_GIT_COMMIT_SHA};
}
