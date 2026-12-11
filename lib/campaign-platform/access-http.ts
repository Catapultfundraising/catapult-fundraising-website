import { launchFailureSignal } from "./failure-signal";
import { NextResponse } from "next/server";
import { AccessError, accessStatus } from "./access-model";
export function accessFailure(e: unknown) {
 if(accessStatus(e)>=500)launchFailureSignal("website");
 return NextResponse.json({error:e instanceof AccessError?e.message:"Campaign service unavailable. Reload before retrying.",code:e instanceof AccessError?e.code:"unavailable"},{status:accessStatus(e),headers:{"cache-control":"no-store"}});
}
export function sameOriginJson(req: Request) {
 if(req.headers.get("content-type")?.split(";")[0].trim()!=="application/json")return false;
 const origin=req.headers.get("origin");if(!origin)return true;
 try {
  // Next's self-hosted request URL can contain its internal listener port behind TLS.
  // Use the actual Host header, never a caller-supplied forwarded host, with the request scheme.
  const target=new URL(req.url),host=req.headers.get("host");
  if(host){if(!/^[a-z0-9.[\]:-]+$/i.test(host))return false;target.host=host;}
  return origin===target.origin;
 }catch{return false;}
}
