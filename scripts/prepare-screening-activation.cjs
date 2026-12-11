// Offline authoring only. Input is reviewed nonsecret scope and the COMPLETE
// saved batch request inventory, never credentials or browser-supplied authority.
const fs=require("node:fs"),Module=require("node:module"),ts=require("typescript");
const load=Module._load;
Module._load=function(n,p,m){if(n==="server-only")return {};return load.call(this,n,p,m)};
require.extensions[".ts"]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,"utf8"),{fileName:f,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2017,esModuleInterop:true,resolveJsonModule:true}}).outputText,f);
const {sealScreeningActivation,screeningRequestSet}=require("../lib/campaign-platform/screening-runtime.server.ts");
try{
 if(process.argv.length!==3)throw Error("usage");
 const input=JSON.parse(fs.readFileSync(process.argv[2],"utf8"));
 if(!input||typeof input!=="object"||Array.isArray(input)||Object.keys(input).sort().join("|")!=="approval|requestIds"||!Array.isArray(input.requestIds))throw Error("shape");
 if(!input.approval||typeof input.approval!=="object"||Array.isArray(input.approval)||"requestCount" in input.approval||"requestSetDigest" in input.approval)throw Error("approval");
 const approval={...input.approval,...screeningRequestSet(input.requestIds)};
 process.stdout.write(sealScreeningActivation(approval)+"\n");
}catch{
 console.error("Activation artifact refused. Supply one reviewed local JSON file with exact approval fields and all saved requestIds. No installation or provider request occurred.");
 process.exitCode=1;
}
