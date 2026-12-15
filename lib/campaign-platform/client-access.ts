"use client";
// A fresh server check gates downloads, including their final emission after async rendering.
// This cannot retract copies already read or downloaded by an authorized member.
type Guard = () => Promise<boolean>;
let guard: Guard | null = null;
export function installCampaignGuard(next: Guard) { guard=next; return ()=>{if(guard===next)guard=null;}; }
export async function authorizeCampaignDownload() {
 const lease=guard;
 const check=async()=>{if(lease!==guard||(lease&&!await lease()))throw new Error("Campaign permission could not be confirmed. Reload before downloading.");};
 await check();return check;
}
