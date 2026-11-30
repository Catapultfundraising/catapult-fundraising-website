import "server-only";
import {createHash} from "node:crypto";
import {get,head,put,BlobNotFoundError} from "@vercel/blob";
import type {PortalClient} from "@/lib/portal-v2/clients";
import {MAX_MANIFEST,MAX_DOCUMENT,parseManifest,parsePointer,parseSnapshot,type SourceManifest,type DocumentSnapshot} from "./documents";
import {PRODUCTION_SOURCE_PREFIX,productionSourcesReady} from "./production-documents.server";
export const digest=(b:Uint8Array|string)=>createHash("sha256").update(b).digest("hex");
export type PrivateRead={bytes:Buffer;etag:string};
export type DocumentStore={read:(path:string,max:number)=>Promise<PrivateRead|null>;write:(path:string,bytes:Buffer,expected:string|null)=>Promise<void>};
/** Preview admission can never switch a future production corpus pointer. */
export const prefix=(client:PortalClient)=>process.env.VERCEL_ENV==="preview"?`employee-cat-sources/employee-preview/${client}`:`${PRODUCTION_SOURCE_PREFIX}/${client}`;
export const pointerPath=(client:PortalClient)=>`${prefix(client)}/current.json`;
export const manifestPath=(client:PortalClient,generation:string)=>`${prefix(client)}/${generation}/manifest.json`;
export const sourcePath=(client:PortalClient,generation:string,id:string)=>`${prefix(client)}/${generation}/${id}.json`;
async function streamBytes(stream:ReadableStream<Uint8Array>,max:number){
 const reader=stream.getReader(),parts:Uint8Array[]=[];let size=0;
 try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.byteLength;if(size>max){await reader.cancel();throw Error("document_size");}parts.push(r.value);}return Buffer.concat(parts);}
 finally{reader.releaseLock();}
}
/** Stable canonical HEAD validator owns CAS, never GET's weak CDN ETag. */
export const privateDocumentStore:DocumentStore={
 async read(path,max){
  let before;
  try{before=await head(path);}catch(e){if(e instanceof BlobNotFoundError)return null;throw Error("document_store");}
  if(!before.etag||before.etag.startsWith("W/")||before.size>max)throw Error("document_metadata");
  const r=await get(path,{access:"private",useCache:false,headers:{"accept-encoding":"identity"}});
  if(!r||r.statusCode!==200||!r.stream)throw Error("document_missing");
  const encoding=r.headers.get("content-encoding");if(encoding&&encoding.toLowerCase()!=="identity")throw Error("document_encoding");
  const bytes=await streamBytes(r.stream,max),after=await head(path);
  if(before.etag!==after.etag||before.size!==bytes.length||after.size!==bytes.length)throw Error("document_changed");
  return {bytes,etag:after.etag};
 },
 async write(path,bytes,expected){
  if(expected?.startsWith("W/"))throw Error("document_etag");
  await put(path,bytes,{access:"private",addRandomSuffix:false,contentType:"application/json",
   ...(expected===null?{allowOverwrite:false}:{allowOverwrite:true,ifMatch:expected})});
 },
};
export function decode(bytes:Buffer):unknown{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}
export type CurrentSources={manifest:SourceManifest;pointer:PrivateRead};
export async function currentSources(client:PortalClient,store:DocumentStore=privateDocumentStore):Promise<CurrentSources|null>{
 const activation=process.env.VERCEL_ENV==="production"?await productionSourcesReady(store):null;
 if(process.env.VERCEL_ENV!=="preview"&&!activation)return null;
 const pointer=await store.read(pointerPath(client),1000);if(!pointer)return null;
 const p=parsePointer(decode(pointer.bytes),client);if(!p)throw Error("document_pointer");
 if(activation&&(p.generation!==activation.clients[client].generation||p.manifestSha256!==activation.clients[client].manifestSha256))throw Error("document_activation");
 const raw=await store.read(manifestPath(client,p.generation),MAX_MANIFEST);
 if(!raw||digest(raw.bytes)!==p.manifestSha256)throw Error("document_manifest");
 const manifest=parseManifest(decode(raw.bytes),client);if(!manifest||manifest.generation!==p.generation)throw Error("document_manifest");
 return {manifest,pointer};
}
export async function sourceSnapshot(client:PortalClient,manifest:SourceManifest,id:string,store:DocumentStore=privateDocumentStore):Promise<DocumentSnapshot>{
 const source=manifest.sources.find(s=>s.id===id);if(!source)throw Error("document_scope");
 const raw=await store.read(sourcePath(client,manifest.generation,id),MAX_DOCUMENT);
 if(!raw||digest(raw.bytes)!==source.payloadSha256)throw Error("document_hash");
 const doc=parseSnapshot(decode(raw.bytes),client,manifest.generation,id);if(!doc)throw Error("document_shape");
 return doc;
}
export async function stillCurrent(client:PortalClient,current:CurrentSources,store:DocumentStore=privateDocumentStore){
 if(process.env.VERCEL_ENV!=="preview"){
  const a=await productionSourcesReady(store);
  if(!a||current.manifest.generation!==a.clients[client].generation||digest(JSON.stringify(current.manifest))!==a.clients[client].manifestSha256)return false;
 }
 const p=await store.read(pointerPath(client),1000);
 return !!p&&p.etag===current.pointer.etag&&p.bytes.equals(current.pointer.bytes);
}
