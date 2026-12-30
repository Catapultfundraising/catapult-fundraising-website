import { CampaignAccess, AccessError, type CampaignRef, type CampaignRole, type Principal } from "./access-model";
export type AccessCommand = { op: string; ref?: CampaignRef; email?: string; role?: CampaignRole | null; token?: string; invitationId?: string; name?: string; body?: string; operation?: "read"|"service"|"download"|"hosting" };
export async function runAccess(service: CampaignAccess,s:Principal,b:AccessCommand):Promise<unknown>{
 if(!b||typeof b.op!=="string")throw new AccessError("invalid","Invalid access request.");
 const ref=b.ref as CampaignRef;
 switch(b.op){
 case "list": return {campaigns:await service.list(s)};
 case "read": {const x=await service.read(s,ref);return {body:x.body,tenantId:ref.tenantId,role:x.role};}
 case "check": {const x=await service.read(s,ref);return {role:x.role,tenantId:ref.tenantId,id:ref.id};}
 case "save": if(typeof b.name!=="string"||!b.name.trim()||b.name.length>256||typeof b.body!=="string"||b.body.length>8_000_000)break;await service.save(s,ref,b.name,b.body);return {ok:true};
 case "team": return service.team(s,ref);
 case "invite": if(typeof b.email!=="string"||typeof b.role!=="string")break;return service.invite(s,ref,b.email,b.role);
 case "redeem": if(typeof b.token!=="string")break;return service.redeem(s,b.token);
 case "member": if(typeof b.email!=="string")break;await service.member(s,ref,b.email,b.role as CampaignRole|null);return {ok:true};
 case "revoke": if(typeof b.invitationId!=="string")break;await service.revoke(s,ref,b.invitationId);return {ok:true};
 }throw new AccessError("invalid","Invalid access request.");
}
