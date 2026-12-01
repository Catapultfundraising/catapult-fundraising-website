// Fictional workbooks only. ZIP option flags change compression hints, never import identity.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { fileInfo, inspectSourceFile } from "../lib/portal-v2/source-file-preview";
import { workbookParts, zipParts } from "./fixtures/source-ooxml-test-fixture";

const settings = { format: "xlsx" as const, sheet: "Data", headerRow: 1 };
const encoded = (bytes: Buffer) => bytes.toString("base64");
function firstCentral(bytes: Buffer) { return bytes.readUInt32LE(bytes.length - 6); }

for (const flags of [0, 2, 4, 6, 0x800, 0x802, 0x804, 0x806]) {
  test(`DEFLATE compression hints 0x${flags.toString(16)} preserve original values and digest`, () => {
    const raw = zipParts(workbookParts(), { flags });
    assert.deepEqual(fileInfo(encoded(raw), "xlsx").sheets, ["Data"]);
    const parsed = inspectSourceFile(encoded(raw), settings);
    assert.deepEqual(parsed.headers, ["Client_ID", "CPTID", "Campaign Ask", "New Notes"]);
    assert.deepEqual(parsed.rows, [["0001", "900001", "1500.25", "Exact numeric visit"]]);
    assert.deepEqual(parsed.lines, [2]);
    assert.equal(parsed.numericLexemes.get("0|1"), "900001");
    assert.equal(parsed.fileDigest, createHash("sha256").update(raw).digest("hex"));
    assert.equal(parsed.byteLength, raw.length);
  });
}
test("stored entries permit UTF8 only, never DEFLATE-only options", () => {
  for (const flags of [0, 0x800])
    assert.deepEqual(fileInfo(encoded(zipParts(workbookParts(), { method: 0, flags })), "xlsx").sheets, ["Data"]);
  for (const flags of [2, 4, 6, 0x802, 0x804, 0x806])
    assert.throws(() => fileInfo(encoded(zipParts(workbookParts(), { method: 0, flags })), "xlsx"), /XLSX/);
});
test("encryption, descriptors and every other unsupported flag remain rejected with compression hints", () => {
  for (let bit = 0; bit < 16; bit++) {
    if ([1, 2, 11].includes(bit)) continue;
    const raw = zipParts(workbookParts(), { flags: 6 | (1 << bit) });
    assert.throws(() => fileInfo(encoded(raw), "xlsx"), /XLSX/, `flag bit ${bit}`);
  }
});
test("local/central flag, method, CRC and size disagreements remain rejected", () => {
  const original = zipParts(workbookParts(), { flags: 6 });
  const central = firstCentral(original);
  for (const [offset, value, width] of [
    [6, 2, 2], [central + 8, 2, 2], [8, 0, 2], [central + 10, 0, 2],
    [14, 0, 4], [18, 0x40000000, 4], [22, 0x40000000, 4],
    [central + 20, 0x40000000, 4], [central + 24, 0x40000000, 4],
  ]) {
    const raw = Buffer.from(original);
    if (width === 2) raw.writeUInt16LE(value, offset); else raw.writeUInt32LE(value, offset);
    assert.throws(() => fileInfo(encoded(raw), "xlsx"), /XLSX/);
  }
});
test("compression hints do not bypass bounded inflation", () => {
  const raw = zipParts({ ...workbookParts(), "xl/media/fictional.bin": Buffer.alloc(8 * 1024 * 1024 + 1) }, { flags: 6 });
  assert.throws(() => fileInfo(encoded(raw), "xlsx"), /XLSX/);
});
test("explicit row 9 headers and physical data-row numbers remain supported", () => {
  const parts = workbookParts();
  parts["xl/worksheets/sheet1.xml"] = parts["xl/worksheets/sheet1.xml"]
    .replace(/r="([A-D])([12])"/g, (_, col, row) => `r="${col}${Number(row) + 8}"`)
    .replace(/<row r="([12])"/g, (_, row) => `<row r="${Number(row) + 8}"`);
  const bytes = encoded(zipParts(parts, { flags: 6 }));
  assert.throws(() => inspectSourceFile(bytes, settings), /header/);
  const parsed = inspectSourceFile(bytes, { ...settings, headerRow: 9 });
  assert.deepEqual(parsed.lines, [10]);
  assert.deepEqual(parsed.rows[0], ["0001", "900001", "1500.25", "Exact numeric visit"]);
});
const forms = '<FormTemplates xmlns="http://schemas.microsoft.com/sharepoint/v3/contenttype/forms"><Display>DocumentLibraryForm</Display></FormTemplates>';
test("empty SharePoint content-type marker is accepted only in its inert customXml forms part", () => {
  const raw = zipParts({ ...workbookParts(), "customXml/item3.xml": "<?mso-contentType?>" + forms }, { flags: 6 });
  assert.deepEqual(fileInfo(encoded(raw), "xlsx").sheets, ["Data"]);
  const parsed = inspectSourceFile(encoded(raw), settings);
  assert.equal(parsed.rows[0][3], "Exact numeric visit");
  assert.equal(parsed.fileDigest, createHash("sha256").update(raw).digest("hex"));
});
test("SharePoint support does not admit other, repeated, nested, payload-bearing or active XML instructions", () => {
  for (const [name, text] of [
    ["customXml/item3.xml", '<?xml-stylesheet href="https://invalid.test/style"?>' + forms],
    ["customXml/item3.xml", '<?mso-contentType load="https://invalid.test/x"?>' + forms],
    ["customXml/item3.xml", "<?mso-contentType?><?mso-contentType?>" + forms],
    ["customXml/item3.xml", '<?mso-contentType?><Other xmlns="urn:wrong"/>'],
    ["customXml/item3.xml", forms.replace("</Display>", "</Display><?mso-contentType?>")],
    ["customXml/item3.xml", "<!DOCTYPE FormTemplates [<!ENTITY e 'blocked'>]><?mso-contentType?>" + forms],
    ["docProps/custom.xml", "<?mso-contentType?>" + forms],
    ["xl/worksheets/sheet1.xml", "<?mso-contentType?>" + workbookParts()["xl/worksheets/sheet1.xml"]],
  ]) {
    const raw = zipParts({ ...workbookParts(), [name]: text }, { flags: 6 });
    assert.throws(() => fileInfo(encoded(raw), "xlsx"), /OOXML|SharePoint/);
  }
});
