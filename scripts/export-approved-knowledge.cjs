#!/usr/bin/env node
// Restricted operator CLI. No source discovery, network, approvals, credentials or default output.
const fs=require("node:fs"),path=require("node:path"),Module=require("node:module"),ts=require("typescript");
const base=path.join(__dirname,"../lib/campaign-platform");
for(const ext of [".ts"])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017}}).outputText,f);
const {publishLegacy,publishPassages}=require(path.join(base,"approved-knowledge.ts"));
function main(){
 const args=process.argv.slice(2),options={};
 for(let i=0;i<args.length;i+=2){if(!["--kind","--candidate","--review","--out"].includes(args[i])||!args[i+1]||options[args[i]])throw Error("arguments");options[args[i]]=args[i+1]}
 if(Object.keys(options).length!==4||!["guidance","website","passages"].includes(options["--kind"]))throw Error("arguments");
 const candidate=JSON.parse(fs.readFileSync(options["--candidate"],"utf8")),review=JSON.parse(fs.readFileSync(options["--review"],"utf8"));
 const out=options["--kind"]==="passages"?publishPassages(candidate,review):publishLegacy(candidate,review,options["--kind"]);
 const dest=path.resolve(options["--out"]),temporary=dest+".candidate-"+require("node:crypto").randomBytes(12).toString("hex");
 try{fs.writeFileSync(temporary,JSON.stringify(out,null,1)+"\n",{flag:"wx",mode:0o600});fs.renameSync(temporary,dest)}finally{if(fs.existsSync(temporary))fs.unlinkSync(temporary)}
 console.log(JSON.stringify({published:true,kind:options["--kind"]}));
}
try{main()}catch{console.error("Publication refused: verify explicit current approval, exact hashes, policy/audience, resolved redactions and output path. Existing artifact retained.");process.exitCode=1}
