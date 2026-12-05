// Generated SQL boundary only; no database engine/credentials/real transaction.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),ts=require("typescript"),Module=require("node:module");
const backend=process.env.CP_BACKEND_FIXTURE_ROOT;if(!backend)throw Error("Set exact backend fixture root");
const web=process.cwd(),original=Module._load,queries=[];let fail=false;
for(const ext of [".ts",".tsx"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);
Module._load=function(n,p,main){
 if(n==="@/lib/db")return {getDb:()=>({kind:"mssql"})};
 if(n==="@/lib/db/mssql")return {q:async(sql,params)=>{queries.push({kind:"read",sql,params});return []},
  qOnce:async(sql,params)=>{queries.push({kind:"once",sql,params});if(fail)throw {number:51002};return []}};
 if(n.startsWith("@/"))n=path.join(backend,n.slice(2));
 return original.call(this,n,p,main);
};
(async()=>{
 const {accessPort}=require(path.join(backend,"lib/campaignPlatform.ts"));
 const {servicesId}=require(path.join(backend,"lib/campaign-platform/services-model.ts"));
 const ref={tenantId:"fictional-owner",id:"fictional-campaign"};
 const c={actor:{email:"owner@example.invalid",tenantId:ref.tenantId},ref,expected:"fictional-acl",expectedBody:"fictional-source",
  next:"fictional-next-acl",services:{expected:"fictional-history",next:"fictional-next-history"}};
 await accessPort.commit(c);
 const q=queries.find(q=>q.kind==="once");assert.ok(q);
 const sql=q.sql;
 assert.match(sql,/SET XACT_ABORT ON/);assert.match(sql,/BEGIN TRANSACTION/);
 assert.match(sql,/cp_accounts WITH \(HOLDLOCK\).*email=@actorEmail AND tenant_id=@actorTenant/);
 const acl=sql.indexOf("id COLLATE Latin1_General_100_BIN2=@acl"),body=sql.indexOf("DECLARE @actualBody"),service=sql.indexOf("DECLARE @actualService");
 assert.ok(acl<body&&body<service,"all writes share ACL lock and exact body check first");
 assert.match(sql,/SELECT @actualService=body FROM engage\.cp_campaigns WITH \(UPDLOCK,HOLDLOCK\) WHERE tenant_id=@t AND id COLLATE Latin1_General_100_BIN2=@serviceId/);
 assert.match(sql,/DATALENGTH\(@actualService\)<>DATALENGTH\(@serviceExpected\)/);
 assert.match(sql,/@actualService COLLATE Latin1_General_100_BIN2<>@serviceExpected COLLATE Latin1_General_100_BIN2/);
 assert.match(sql,/CP_SERVICES_CHANGED/);assert.match(sql,/IF @@TRANCOUNT>0 ROLLBACK TRANSACTION/);
 assert.equal(q.params.serviceId,servicesId(ref.id));assert.equal(q.params.serviceExpected,c.services.expected);
 assert.equal(q.params.serviceNext,c.services.next);assert.equal(q.params.checkBody,1);
 const before=queries.length;await assert.rejects(accessPort.commit({...c,expectedBody:undefined}),e=>e.code==="invalid");assert.equal(queries.length,before);
 fail=true;await assert.rejects(accessPort.commit(c),e=>e.code==="conflict");
 assert.equal(queries.filter(q=>q.kind==="once").length,2,"one call per attempted write, never automatic retry");
 await accessPort.owned(ref.tenantId);assert.match(queries.at(-1).sql,/id NOT LIKE 'cp-services-%'/);
 const reserved=queries.length;await assert.rejects(accessPort.commit({...c,ref:{...ref,id:servicesId(ref.id)}}),e=>e.code==="invalid");assert.equal(queries.length,reserved);
 console.log("PASS generated SQL: reserved sidecar exclusion, source required, same transaction ACL/body/service locks, binary + byte-length CAS, rollback, no retry on ambiguous/conflict, scope-bound params. Generated-query proof only, not live SQL execution.");
})().catch(e=>{console.error(e);process.exitCode=1});
