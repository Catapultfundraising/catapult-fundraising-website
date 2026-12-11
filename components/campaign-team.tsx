"use client";
import { useEffect, useRef, useState } from "react";
type Ref={tenantId:string;id:string};
type Role="administrator"|"staff"|"viewer";
type Team={owner:{email:string};members:{email:string;role:Role}[];invitations:{id:string;email:string;role:Role;expiresAt:number;status:string}[]};
export async function accessRequest(command:object) {
 const r=await fetch("/api/campaign-platform/access",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(command),cache:"no-store"});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||"Could not confirm campaign access."),{status:r.status,code:j.code});return j;
}
export function CampaignTeam({campaign,role,onDenied}:{campaign:Ref;role:Role;onDenied:()=>void}) {
 const [team,setTeam]=useState<Team|null>(null),[open,setOpen]=useState(false),[email,setEmail]=useState(""),[inviteRole,setInviteRole]=useState<Role>("viewer"),[link,setLink]=useState(""),[msg,setMsg]=useState(""),[busy,setBusy]=useState(false);
 const lifecycle=useRef(0);
 useEffect(()=>()=>{lifecycle.current++;},[]);
 const command=async(b:object,ticket:number)=>{
   try{
     const result=await accessRequest({...b,ref:campaign});
     if(ticket!==lifecycle.current)throw new Error("Stale campaign scope");
     return result;
   }catch(e){
     if(ticket===lifecycle.current&&(e as {status:number}).status===403)onDenied();
     throw e;
   }
 };
 async function refresh(ticket=lifecycle.current){
   const result=await command({op:"team"},ticket);
   if(ticket===lifecycle.current)setTeam(result);
 }
 useEffect(()=>{const ticket=lifecycle.current;if(open&&role==="administrator")void refresh(ticket).catch(e=>{if(ticket===lifecycle.current)setMsg(e.message);});},[open,role]); // eslint-disable-line react-hooks/exhaustive-deps
 async function run(b:object){
   const ticket=lifecycle.current;setBusy(true);setMsg("");setLink("");
   try{
     const result=await command(b,ticket);
     if(ticket!==lifecycle.current)return;
     if(result.accepted)setMsg("Invitation accepted by the email provider. Inbox delivery is not confirmed. You can revoke the link below.");
     if(result.token){setLink(`${window.location.origin}/campaign-platform-preview#invite=${encodeURIComponent(result.token)}`);setMsg("Link created. Copy it now; it will not be shown again. No email was sent.");}
     await refresh(ticket);
   }catch(e){if(ticket===lifecycle.current)setMsg((e as Error).message);}
   finally{if(ticket===lifecycle.current)setBusy(false);}
 }
 return <section className="rounded-lg border bg-white p-4 space-y-3 text-sm"><div className="flex flex-wrap gap-3 items-center"><strong>Campaign access: {role==="viewer"?"Read-only viewer":role}</strong>{role==="administrator"&&<button className="underline" onClick={()=>{setOpen(!open);setLink("");}}>Manage campaign access</button>}</div>
 <p className="text-xs text-gray-600">Administrators manage access. Staff edit campaign data. Viewers can read and download. All members are internal readers, including supporting files; “internal only” is a publication label, not a role restriction. Planning/approval contacts do not grant access. Removing access cannot erase copies already read or downloaded.</p>
 {open&&role==="administrator"&&<><p className="text-xs">Send invitation links privately to the named recipient. The recipient must sign in or create an account with that email, then accept the link. Mailbox verification is required when account security is enabled. Links expire after 7 days and can be accepted once. Automated email requires a separately approved sending window.</p><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void run({op:"invite",email,role:inviteRole});}}><input aria-label="Invite email" type="email" required className="rounded border px-2 py-1" value={email} onChange={e=>setEmail(e.target.value)}/><select aria-label="Invitation role" value={inviteRole} onChange={e=>setInviteRole(e.target.value as Role)}>{(["viewer","staff","administrator"] as Role[]).map(r=><option key={r}>{r}</option>)}</select><button disabled={busy} className="rounded border px-3 py-1">Create private invitation link</button><button type="button" disabled={busy} className="rounded border px-3 py-1" onClick={()=>void run({op:"inviteEmail",email,role:inviteRole})}>Email invitation</button></form>
 {link&&<div className="space-y-2"><input aria-label="Private invitation link" className="w-full rounded border p-2" value={link} readOnly/><button className="underline" onClick={()=>{const ticket=lifecycle.current;void navigator.clipboard.writeText(link).then(()=>{if(ticket===lifecycle.current)setMsg("Private invitation link copied. Send it only to the named recipient.");}).catch(()=>{if(ticket===lifecycle.current)setMsg("Select and copy the link above.");});}}>Copy private link</button><button className="ml-3 underline" onClick={()=>setLink("")}>Hide link</button></div>}
 {team&&<><p><b>{team.owner.email}</b> · Owner · permanent administrator</p>{team.members.map(m=><div key={m.email} className="flex flex-wrap gap-2"><span>{m.email}</span><select aria-label={`Role for ${m.email}`} disabled={busy} value={m.role} onChange={e=>void run({op:"member",email:m.email,role:e.target.value})}>{(["viewer","staff","administrator"] as Role[]).map(r=><option key={r}>{r}</option>)}</select><button disabled={busy} className="underline" onClick={()=>{if(confirm(`Remove ${m.email} from this campaign?`))void run({op:"member",email:m.email,role:null});}}>Remove access</button></div>)}<h3 className="font-semibold">Invitation history</h3>{team.invitations.map(i=><div key={i.id} className="flex flex-wrap gap-2"><span>{i.email} · {i.role} · {i.status} · expires {new Date(i.expiresAt).toLocaleString()}</span>{i.status==="pending"&&<button disabled={busy} className="underline" onClick={()=>void run({op:"revoke",invitationId:i.id})}>Revoke link</button>}</div>)}</>}
 </>}{msg&&<p role="status">{msg}</p>}</section>;
}
