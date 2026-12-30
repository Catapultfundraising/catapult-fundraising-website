import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { CampaignAccess, AccessError, accessStatus, aclId, isControlId, parseAccess, validCampaignId, type AccessPort, type AccessCommit, type Principal, type CampaignRef } from "../../lib/campaign-platform/access-model";
import { runAccess } from "../../lib/campaign-platform/access-command";

// Pure model tests ONLY. This port is an intentionally atomic in-memory contract
// double, not evidence that any SQL adapter implements this contract.
const owner = {email:"owner@example.test",tenantId:"tenant-a"};
const admin = {email:"admin@example.test",tenantId:"tenant-b"};
const staff = {email:"staff@example.test",tenantId:"tenant-b"};
const viewer = {email:"viewer@example.test",tenantId:"tenant-b"};
const outsider = {email:"outsider@example.test",tenantId:"tenant-b"};
const otherOwner = {email:"otherowner@example.test",tenantId:"tenant-b"};
const ref = {tenantId:"tenant-a",id:"campaign1"};
const copy = <T,>(v:T):T => structuredClone(v);
const key = (r:CampaignRef) => `${r.tenantId}/${r.id}`;
function error(code:string):never { throw new AccessError(code as any,`Fixture ${code}`); }
function gate() {
 let release!:()=>void;
 const promise = new Promise<void>(r=>release=r);
 return {promise,release};
}
class MemoryPort implements AccessPort {
 accounts = new Map([owner,admin,staff,viewer,outsider,otherOwner].map(p=>[p.email,copy(p)]));
 owners = new Map([[owner.tenantId,owner],[otherOwner.tenantId,otherOwner]]);
 rows = new Map<string,string>([[key(ref),'{"name":"original"}']]);
 commits:AccessCommit[] = [];
 pause: null | {match:(c:AccessCommit)=>boolean; arrived:ReturnType<typeof gate>; resume:ReturnType<typeof gate>} = null;
 async account(email:string) { return copy(this.accounts.get(email)??null); }
 async owner(tenantId:string) { return copy(this.owners.get(tenantId)??null); }
 async read(r:CampaignRef) { return this.rows.get(key(r))??null; }
 async owned(tenantId:string) { return [...this.rows].filter(([k])=>k.startsWith(tenantId+"/")).map(([k,body])=>({id:k.slice(tenantId.length+1),body})); }
 async controls() { return [...this.rows].filter(([k])=>isControlId(k.slice(k.indexOf("/")+1))).map(([k,body])=>({tenantId:k.slice(0,k.indexOf("/")),id:k.slice(k.indexOf("/")+1),body})); }
 async commit(c:AccessCommit) {
  const pause=this.pause;
  if(pause?.match(c)) { this.pause=null; pause.arrived.release(); await pause.resume.promise; }
  // No await from this point to mutation: current actor check and expected ACL
  // comparison are part of the SAME atomic critical section.
  const a=this.accounts.get(c.actor.email), o=this.owners.get(c.ref.tenantId);
  if(!a||a.tenantId!==c.actor.tenantId||!o)error("denied");
  const aclRef={...c.ref,id:aclId(c.ref.id)}, raw=this.rows.get(key(aclRef))??null;
  if(raw!==c.expected)error("conflict");
  const state=parseAccess(raw,c.ref);
  const role=a.email===o.email&&a.tenantId===o.tenantId?"administrator":state?.members.find(m=>m.email===a.email)?.role??null;
  if(c.body!==undefined && role!=="administrator"&&role!=="staff")error("denied");
  if(c.creating && (a.email!==o.email||a.tenantId!==o.tenantId))error("denied");
  if(c.next!==undefined) {
   const next=parseAccess(c.next,c.ref)!;
   // Non-admin ACL commits must be redemption of that actor's still-pending
   // invitation. Secret/email/expiry checks belong to the tested service.
   const accepted=state?.invites.find(i=>i.email===a.email&&i.usedAt===null&&i.revokedAt===null&&next.invites.some(n=>n.id===i.id&&n.usedAt!==null));
   if(role!=="administrator"&&!accepted)error("denied");
   this.rows.set(key(aclRef),c.next);
  }
  if(c.body!==undefined)this.rows.set(key(c.ref),c.body);
  this.commits.push(copy(c));
 }
 hold(match:(c:AccessCommit)=>boolean) {
  const p={match,arrived:gate(),resume:gate()};
  this.pause=p; return p;
 }
}
function setup() {
 const port=new MemoryPort(); let now=1_800_000_000_000;
 const svc=new CampaignAccess(port,()=>now);
 return {port,svc,advance:(ms:number)=>{now+=ms;},now:()=>now};
}
async function denied(fn:()=>Promise<unknown>,code="denied") {
 await assert.rejects(fn,e=>e instanceof AccessError&&e.code===code);
}
async function grant(f:ReturnType<typeof setup>,p:Principal,role:"administrator"|"staff"|"viewer") {
 const i=await f.svc.invite(owner,ref,p.email,role); await f.svc.redeem(p,i.token); return i;
}
const rawAcl=(p:MemoryPort)=>p.rows.get(key({...ref,id:aclId(ref.id)}))??null;
const tokenData=(token:string)=>JSON.parse(Buffer.from(token,"base64url").toString("utf8"));
const encode=(data:unknown)=>Buffer.from(JSON.stringify(data)).toString("base64url");
async function unchanged(p:MemoryPort,fn:()=>Promise<unknown>,code="denied") {
 const before=copy([...p.rows]); const count=p.commits.length;
 await denied(fn,code); assert.deepEqual([...p.rows],before); assert.equal(p.commits.length,count);
}

test("campaign IDs allow hyphens and reject ALL C0 controls, DEL, reserved IDs and oversized values",()=>{
 for(const id of ["campaign-1","a-b-c","id_1","x"])assert.equal(validCampaignId(id),true,id);
 for(let i=0;i<32;i++)assert.equal(validCampaignId(`a${String.fromCharCode(i)}b`),false,`control ${i}`);
 assert.equal(validCampaignId("a\u007fb"),false,"DEL");
 for(const id of ["","cp-acl-test","CP-ACL-test","Cp-AcL-test","a/b","a\\b","x".repeat(65),null,3])assert.equal(validCampaignId(id),false,String(id));
});
test("malformed references reject as invalid rather than throwing untyped exceptions",async()=>{
 const f=setup();
 for(const malformed of [null,undefined,{},[],3,"x",{tenantId:"tenant-a"},{id:ref.id},{tenantId:3,id:ref.id},{tenantId:"tenant-a",id:3},{tenantId:"A",id:ref.id}])
  await unchanged(f.port,()=>f.svc.read(owner,malformed as any),"invalid");
});
test("malformed principals fail closed with typed errors and no storage writes",async()=>{
 const f=setup();
 for(const p of [null,undefined,{},[],{email:3,tenantId:"tenant-a"},{email:owner.email},{email:owner.email,tenantId:3}]) {
  const before=copy([...f.port.rows]);
  await assert.rejects(()=>f.svc.save(p as any,ref,"bad","bad"),e=>e instanceof AccessError&&(e.code==="denied"||e.code==="invalid"));
  assert.deepEqual([...f.port.rows],before);
 }
});
test("owner always administrator, cannot be downgraded, removed or invited",async()=>{
 const f=setup(); const team=await f.svc.team(owner,ref);
 assert.deepEqual(team.owner,{email:owner.email,role:"administrator",immutable:true});
});
test("immutable owner commands leave storage unchanged even for delegated administrators",async()=>{
 const f=setup(); await grant(f,admin,"administrator");
 for(const actor of [owner,admin]) {
  await unchanged(f.port,()=>f.svc.member(actor,ref,owner.email,null));
  await unchanged(f.port,()=>f.svc.member(actor,ref,owner.email,"viewer"));
  await unchanged(f.port,()=>f.svc.invite(actor,ref,owner.email,"staff"),"invalid");
 }
 assert.equal((await f.svc.read(owner,ref)).role,"administrator");
});
test("uninvited cross-tenant/campaign callers and forged actor tenants cannot access anything",async()=>{
 const f=setup(); const r2={tenantId:"tenant-a",id:"campaign2"}; f.port.rows.set(key(r2),"{}");
 for(const p of [outsider,otherOwner,{...owner,tenantId:"tenant-b"},{email:"missing@example.test",tenantId:"tenant-a"}]) {
  await unchanged(f.port,()=>f.svc.read(p,ref));
  await unchanged(f.port,()=>f.svc.save(p,ref,"x","changed"));
 }
 await grant(f,staff,"staff");
 await unchanged(f.port,()=>f.svc.read(staff,r2));
 await unchanged(f.port,()=>f.svc.save(staff,r2,"x","changed"));
});
test("viewer can read/check/list but cannot save or change team; staff can save not manage team",async()=>{
 const f=setup(); await grant(f,viewer,"viewer"); await grant(f,staff,"staff");
 assert.equal((await f.svc.read(viewer,ref)).role,"viewer");
 assert.deepEqual(await runAccess(f.svc,viewer,{op:"check",ref}),{role:"viewer",tenantId:ref.tenantId,id:ref.id});
 assert.equal((await f.svc.list(viewer)).length,1);
 await unchanged(f.port,()=>f.svc.save(viewer,ref,"x","bad"));
 await f.svc.save(staff,ref,"updated","new body"); assert.equal(await f.port.read(ref),"new body");
 for(const p of [viewer,staff]) {
  await unchanged(f.port,()=>f.svc.team(p,ref));
  await unchanged(f.port,()=>f.svc.invite(p,ref,outsider.email,"administrator"));
  await unchanged(f.port,()=>f.svc.member(p,ref,staff.email,null));
  await unchanged(f.port,()=>f.svc.revoke(p,ref,"nonexistent"));
 }
});
test("only owner creates a missing campaign; member access cannot create or expose controls",async()=>{
 const f=setup(); const missing={...ref,id:"missing"};
 await f.svc.save(owner,missing,"new","{}"); assert.equal(await f.port.read(missing),"{}");
 await grant(f,staff,"staff"); f.port.rows.delete(key(ref));
 await unchanged(f.port,()=>f.svc.save(staff,ref,"new","{}"));
 for(const op of ["read","save","team","check"])await unchanged(f.port,()=>runAccess(f.svc,owner,{op,ref:{...ref,id:aclId(ref.id)},name:"x",body:"{}"}),"invalid");
 assert.equal((await f.svc.list(owner)).length,1);
});
test("invitations persist only hashes; team and commands do not expose secret/hash",async()=>{
 const f=setup(); const i=await f.svc.invite(owner,ref,"  STAFF@EXAMPLE.TEST ","staff"),t=tokenData(i.token);
 assert.match(t.secret,/^[A-Za-z0-9_-]{43}$/);
 const raw=rawAcl(f.port)!; assert.ok(!raw.includes(t.secret)); assert.ok(!raw.includes(i.token));
 const state=JSON.parse(raw); assert.equal(state.invites[0].hash,createHash("sha256").update(t.secret).digest("hex"));
 const team=JSON.stringify(await f.svc.team(owner,ref)); assert.ok(!team.includes(t.secret)); assert.ok(!team.includes(state.invites[0].hash));
 const response=JSON.stringify(await runAccess(f.svc,owner,{op:"read",ref})); assert.ok(!response.includes("invites"));
});
test("redeem binds exact normalized account email, secret and campaign",async()=>{
 const f=setup(); const i=await f.svc.invite(owner,ref,staff.email,"staff"),t=tokenData(i.token);
 await unchanged(f.port,()=>f.svc.redeem(outsider,i.token));
 await unchanged(f.port,()=>f.svc.redeem(staff,encode({...t,secret:"A".repeat(43)})));
 await unchanged(f.port,()=>f.svc.redeem(staff,encode({...t,id:"campaign2"})));
 await unchanged(f.port,()=>f.svc.redeem(staff,encode({...t,tenantId:"tenant-b"})));
 assert.equal((await f.svc.redeem({...staff,email:" STAFF@EXAMPLE.TEST "},i.token)).role,"staff");
 await unchanged(f.port,()=>f.svc.redeem(staff,i.token),"conflict");
});
test("expiry boundary and revoke/replay fail closed without mutation",async()=>{
 const f=setup(); const i=await f.svc.invite(owner,ref,staff.email,"staff");
 f.advance(i.expiresAt-f.now()); await unchanged(f.port,()=>f.svc.redeem(staff,i.token),"expired");
 assert.equal((await f.svc.team(owner,ref)).invitations[0].status,"expired");
 const j=await f.svc.invite(owner,ref,staff.email,"staff"); await f.svc.revoke(owner,ref,tokenData(j.token).invitationId);
 await unchanged(f.port,()=>f.svc.redeem(staff,j.token),"conflict");
 const k=await f.svc.invite(owner,ref,staff.email,"staff"); await f.svc.redeem(staff,k.token);
 await unchanged(f.port,()=>f.svc.revoke(owner,ref,tokenData(k.token).invitationId),"conflict");
});
test("replacement invitations and membership version fencing prevent stale privilege restoration",async()=>{
 const f=setup(); await grant(f,staff,"staff");
 const old=await f.svc.invite(owner,ref,staff.email,"administrator");
 const fresh=await f.svc.invite(owner,ref,staff.email,"viewer");
 await unchanged(f.port,()=>f.svc.redeem(staff,old.token),"conflict");
 await f.svc.member(owner,ref,staff.email,null);
 await unchanged(f.port,()=>f.svc.redeem(staff,fresh.token),"conflict");
 await unchanged(f.port,()=>f.svc.read(staff,ref));
 // Isolate the version fence independently of normal invite revocation.
 const newer=await f.svc.invite(owner,ref,staff.email,"staff");
 const state=JSON.parse(rawAcl(f.port)!); state.members.find((m:any)=>m.email===staff.email).version++;
 f.port.rows.set(key({...ref,id:aclId(ref.id)}),JSON.stringify(state));
 await unchanged(f.port,()=>f.svc.redeem(staff,newer.token),"conflict");
});
test("malformed tokens and command shapes fail without commits",async()=>{
 const f=setup();
 for(const token of ["","x","{}".repeat(1100),encode(null),encode({v:2}),encode({v:1,tenantId:ref.tenantId,id:ref.id,invitationId:"x",secret:"x",extra:1})])
  await unchanged(f.port,()=>f.svc.redeem(staff,token),"invalid");
 for(const command of [null,{}, {op:"unknown"},{op:"save",ref,name:" ",body:"{}"},{op:"save",ref,name:"a".repeat(257),body:"{}"},{op:"save",ref,name:"x",body:5},{op:"invite",ref,email:staff.email,role:"root"},{op:"member",ref,email:staff.email,role:undefined}])
  await unchanged(f.port,()=>runAccess(f.svc,owner,command as any),"invalid");
});
test("corrupt metadata fails closed, never grants owner fallback or leaks into listing",async()=>{
 const f=setup(); await grant(f,staff,"staff"); const original=JSON.parse(rawAcl(f.port)!);
 const variants:any[]=[null,[],{}, {...original,extra:1},{...original,revision:-1},{...original,version:2},{...original,tenantId:"tenant-b"},{...original,campaignId:"other"},{...original,members:[...original.members,...original.members]},{...original,members:[{email:owner.email,role:"viewer",version:1}]},{...original,members:[{email:staff.email,role:"root",version:1}]},{...original,members:[{email:staff.email,role:"staff",version:1,extra:1}]},{...original,invites:[{...original.invites[0],hash:"plaintext"}]},{...original,invites:[{...original.invites[0],expiresAt:0}]},{...original,invites:[{...original.invites[0],memberVersion:-1}]},{...original,invites:[...original.invites,...original.invites]}];
 for(const value of ["{broken",...variants.map(v=>JSON.stringify(v))]) {
  f.port.rows.set(key({...ref,id:aclId(ref.id)}),value);
  for(const p of [owner,staff]) {
   await unchanged(f.port,()=>f.svc.read(p,ref),"unavailable");
   await unchanged(f.port,()=>f.svc.save(p,ref,"x","bad"),"unavailable");
   assert.deepEqual(await f.svc.list(p),[]);
  }
 }
});
test("corrupt JSON role arrays must not coerce into valid roles or grant edit permission",async()=>{
 const f=setup(); await grant(f,viewer,"viewer");
 const state=JSON.parse(rawAcl(f.port)!); state.members[0].role=["viewer"];
 f.port.rows.set(key({...ref,id:aclId(ref.id)}),JSON.stringify(state));
 await unchanged(f.port,()=>f.svc.save(viewer,ref,"corrupt","UNAUTHORIZED EDIT"),"unavailable");
});
test("corrupt invitation roles must be rejected, not redeemed into array-valued membership",async()=>{
 const f=setup(); const i=await f.svc.invite(owner,ref,viewer.email,"viewer");
 const state=JSON.parse(rawAcl(f.port)!); state.invites[0].role=["viewer"];
 f.port.rows.set(key({...ref,id:aclId(ref.id)}),JSON.stringify(state));
 await unchanged(f.port,()=>f.svc.redeem(viewer,i.token),"unavailable");
});
test("delegated administrator can invite members but cannot read another campaign",async()=>{
 const f=setup(); await grant(f,admin,"administrator");
 const i=await f.svc.invite(admin,ref,staff.email,"staff"); await f.svc.redeem(staff,i.token);
 assert.equal((await f.svc.team(admin,ref)).members.length,2);
 const other={...ref,id:"unrelated"}; await f.svc.save(owner,other,"Other","{}");
 await unchanged(f.port,()=>f.svc.team(admin,other));
 await unchanged(f.port,()=>f.svc.save(admin,other,"bad","{}"));
 await f.svc.member(owner,ref,admin.email,"viewer");
 await unchanged(f.port,()=>f.svc.invite(admin,ref,outsider.email,"staff"));
});
test("downgrade fences paused staff saves just like full removal",async()=>{
 const f=setup(); await grant(f,staff,"staff");
 const hold=f.port.hold(c=>c.actor.email===staff.email&&c.body!==undefined);
 const stale=f.svc.save(staff,ref,"stale","bad"); await hold.arrived.promise;
 await f.svc.member(owner,ref,staff.email,"viewer");
 hold.resume.release(); await denied(()=>stale,"conflict");
 assert.equal((await f.svc.read(staff,ref)).role,"viewer");
 assert.equal(await f.port.read(ref),'{"name":"original"}');
});
test("paused administrator invitation cannot land after that administrator is removed",async()=>{
 const f=setup(); await grant(f,admin,"administrator");
 const hold=f.port.hold(c=>c.actor.email===admin.email);
 const stale=f.svc.invite(admin,ref,outsider.email,"administrator"); await hold.arrived.promise;
 await f.svc.member(owner,ref,admin.email,null);
 const raw=rawAcl(f.port); hold.resume.release(); await denied(()=>stale,"conflict");
 assert.equal(rawAcl(f.port),raw);
});
test("simultaneous redemption admits exactly one winner and replay loses CAS",async()=>{
 const f=setup(); const i=await f.svc.invite(owner,ref,staff.email,"staff");
 const hold=f.port.hold(c=>c.actor.email===staff.email);
 const stale=f.svc.redeem(staff,i.token); await hold.arrived.promise;
 await f.svc.redeem(staff,i.token); hold.resume.release(); await denied(()=>stale,"conflict");
 const state=JSON.parse(rawAcl(f.port)!); assert.equal(state.members.length,1); assert.equal(state.revision,2);
});
test("paused redemption cannot outrun completed invite revocation",async()=>{
 const f=setup(); const i=await f.svc.invite(owner,ref,staff.email,"staff");
 const hold=f.port.hold(c=>c.actor.email===staff.email);
 const stale=f.svc.redeem(staff,i.token); await hold.arrived.promise;
 await f.svc.revoke(owner,ref,tokenData(i.token).invitationId);
 const revoked=rawAcl(f.port); hold.resume.release(); await denied(()=>stale,"conflict");
 assert.equal(rawAcl(f.port),revoked); await denied(()=>f.svc.read(staff,ref));
});
test("paused revoke cannot overwrite completed redemption; fresh revoke requires member removal",async()=>{
 const f=setup(); const i=await f.svc.invite(owner,ref,staff.email,"staff"),id=tokenData(i.token).invitationId;
 const hold=f.port.hold(c=>c.actor.email===owner.email);
 const stale=f.svc.revoke(owner,ref,id); await hold.arrived.promise;
 await f.svc.redeem(staff,i.token); hold.resume.release(); await denied(()=>stale,"conflict");
 assert.equal((await f.svc.read(staff,ref)).role,"staff");
 await unchanged(f.port,()=>f.svc.revoke(owner,ref,id),"conflict");
 await f.svc.member(owner,ref,staff.email,null); await denied(()=>f.svc.read(staff,ref));
});
test("competing administrator mutations CAS instead of losing updates",async()=>{
 const f=setup(); await grant(f,admin,"administrator"); await grant(f,staff,"staff");
 const hold=f.port.hold(c=>c.actor.email===admin.email);
 const stale=f.svc.member(admin,ref,staff.email,"administrator"); await hold.arrived.promise;
 await f.svc.member(owner,ref,staff.email,null);
 const expected=rawAcl(f.port); hold.resume.release(); await denied(()=>stale,"conflict");
 assert.equal(rawAcl(f.port),expected); await denied(()=>f.svc.read(staff,ref));
});
test("paused previously-authorized staff SAVE cannot commit after completed member revoke",async()=>{
 const f=setup(); await grant(f,staff,"staff");
 const hold=f.port.hold(c=>c.actor.email===staff.email&&c.body!==undefined);
 const stale=f.svc.save(staff,ref,"stale","SHOULD NEVER LAND"); await hold.arrived.promise;
 await f.svc.member(owner,ref,staff.email,null);
 const before=copy([...f.port.rows]); hold.resume.release(); await denied(()=>stale,"conflict");
 assert.deepEqual([...f.port.rows],before); assert.equal(await f.port.read(ref),'{"name":"original"}');
});
test("commit rechecks actor at atomic write even without ACL revision changes",async()=>{
 const f=setup(); await grant(f,staff,"staff");
 const hold=f.port.hold(c=>c.actor.email===staff.email&&c.body!==undefined);
 const stale=f.svc.save(staff,ref,"stale","bad"); await hold.arrived.promise;
 f.port.accounts.delete(staff.email); hold.resume.release(); await denied(()=>stale);
 assert.equal(await f.port.read(ref),'{"name":"original"}');
});
test("error/status mapping has stable fail-closed defaults",()=>{
 for(const [code,status] of Object.entries({denied:403,invalid:400,conflict:409,expired:410,unavailable:503,"not-found":404}))assert.equal(accessStatus(new AccessError(code as any,"test")),status);
 assert.equal(accessStatus(new Error("private failure")),503);
});

 test("campaign ID aliases with leading/trailing whitespace are rejected before storage",async()=>{for(const id of [" c1","c1 ","c1\\t","c1\\n"]){assert.equal(validCampaignId(id),false);}});
