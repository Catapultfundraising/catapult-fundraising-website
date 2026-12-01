// Offline actual six-client gateway inspection. Fictional bytes, no SQL, no preview or commit.
const fs = require("node:fs"), path = require("node:path"), Module = require("node:module");
const assert = require("node:assert/strict"), crypto = require("node:crypto"), ts = require("typescript");
const root = process.cwd(), original = Module._load;
require.extensions[".ts"] = (m, file) => m._compile(ts.transpileModule(fs.readFileSync(file, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, esModuleInterop: true }
}).outputText, file);
Module._load = function(name, parent, main) {
  if (name === "server-only") return {};
  if (name.startsWith("@/")) name = path.join(root, name.slice(2));
  return original.call(this, name, parent, main);
};
Object.assign(process.env, { RESEARCH_PASSWORD: "fictional-excel-check", RESEARCH_AUTH_SECRET: "fictional-excel-auth" });
const cookie = crypto.createHash("sha256").update("fictional-excel-check:fictional-excel-auth").digest("hex");
const { NextRequest } = require("next/server");
const { directFileGateway } = require("../lib/portal-v2/direct-file-gateway.server.ts");
const { workbookParts, zipParts } = require("./fixtures/source-ooxml-test-fixture.ts");
const parts = workbookParts();
parts["customXml/item3.xml"] = '<?mso-contentType?><FormTemplates xmlns="http://schemas.microsoft.com/sharepoint/v3/contenttype/forms"/>';
parts["xl/worksheets/sheet1.xml"] = parts["xl/worksheets/sheet1.xml"]
  .replace(/r="([A-D])([12])"/g, (_, col, row) => `r="${col}${Number(row) + 8}"`)
  .replace(/<row r="([12])"/g, (_, row) => `<row r="${Number(row) + 8}"`);
const bytes = zipParts(parts, { flags: 6 }).toString("base64");
const noBackend = () => { throw Error("Inspection must not reach backend or tracking"); };
const deps = { enabled: () => false, inventory: noBackend, secret: noBackend, now: () => 0, tracking: noBackend, call: noBackend };
async function main() {
  let checks = 0;
  for (const client of ["jag", "csnf", "pvas", "wcbhc", "baq", "imas"]) {
    const route = directFileGateway(client, deps);
    async function inspect(parseSettings) {
      const request = new NextRequest(`http://localhost/api/${client}-data-direct-import`, {
        method: "POST", headers: { "content-type": "application/json", origin: "http://localhost", cookie: `catapult_research_auth=${cookie}` },
        body: JSON.stringify({ op: "inspect", bytes, format: "xlsx", parseSettings })
      });
      const response = await route(request);
      return { status: response.status, body: await response.json() };
    }
    const info = await inspect(null);
    assert.equal(info.status, 200);
    assert.deepEqual(info.body.sheets, ["Data"]);
    const wrong = await inspect({ format: "xlsx", sheet: "Data", headerRow: 1 });
    assert.equal(wrong.status, 422);
    assert.equal(wrong.body.code, "file-validation-failed");
    const selected = await inspect({ format: "xlsx", sheet: "Data", headerRow: 9, clientIdFormat: "integer" });
    assert.equal(selected.status, 200);
    assert.deepEqual(selected.body.headers, ["Client_ID", "CPTID", "Campaign Ask", "New Notes"]);
    console.log(`ok ${++checks} - ${client}: Excel DEFLATE/SharePoint inspection, wrong-header rejection, explicit row9 mapping; no backend calls`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
