// Fictional, offline integration tests of the actual Word owners. No download/access bypass.
// node scripts/test-launch-word.cjs [--render]; EVIDENCE_DIR selects artifact directory.
const fs = require("node:fs"), path = require("node:path"), assert = require("node:assert/strict");
const Module = require("node:module"), ts = require("typescript"), { execFileSync } = require("node:child_process");
const root = process.cwd(), originalLoad = Module._load;
for (const ext of [".ts", ".tsx"]) require.extensions[ext] = (m, f) => m._compile(ts.transpileModule(fs.readFileSync(f, "utf8"), {
  fileName: f, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, f);
Module._load = function (name, parent, main) {
  if (name.startsWith("@/")) name = path.join(root, name.slice(2));
  return originalLoad.call(this, name, parent, main);
};
const JSZip = require("jszip");
const { withInfo } = require("../lib/campaign-platform/campaign-info.ts");
const { campaignKit, recordKitVersion, nextActionRows, KIT_REVIEW_NOTICE } = require("../lib/campaign-platform/campaign-kit.ts");
const { setupGiftChartRows, POWERED_BY } = require("../lib/campaign-platform/onboarding.ts");
const { launchMoney, launchMoneyText } = require("../lib/campaign-platform/us-currency.ts");
const { launchWordBlob, wordBlob } = require("../lib/campaign-platform/report-word.ts");
const { kitWordBlob } = require("../lib/campaign-platform/kit-word.ts");
const { SaxesParser } = require("saxes");
const out = path.resolve(process.env.EVIDENCE_DIR || fs.mkdtempSync(path.join(require("node:os").tmpdir(), "launch-word-")));
const decode = s => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const textOf = xml => Array.from(xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g), m => decode(m[1])).join("");
const tablesOf = xml => Array.from(xml.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>/g), m =>
  Array.from(m[0].matchAll(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g), row =>
    Array.from(row[0].matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g), cell => textOf(cell[0]))));
let checks = 0;
function check(label, fn) { fn(); checks++; console.log("PASS " + label); }
async function save(name, blob) {
  assert.equal(blob.type, "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  const bytes = Buffer.from(await blob.arrayBuffer());
  fs.writeFileSync(path.join(out, name + ".docx"), bytes);
  const zip = await JSZip.loadAsync(bytes), xml = await zip.file("word/document.xml").async("string");
  for (const name of Object.keys(zip.files).filter(n => n.endsWith(".xml"))) {
    const parser = new SaxesParser({ xmlns: true }); parser.write(await zip.file(name).async("string")).close();
  }
  const footerNames = Object.keys(zip.files).filter(n => /^word\/footer\d+\.xml$/.test(n));
  check(name + ": valid editable XML with permanent footer", () => {
    assert.equal(footerNames.length, 1); assert.match(xml, /w:footerReference/);
    assert.ok(xml.includes("<w:t")); assert.doesNotMatch(xml, /w:lineRule="exact"/);
  });
  const footer = await zip.file(footerNames[0]).async("string");
  assert.ok(textOf(footer).includes(POWERED_BY)); assert.match(footer, /PAGE/);
  const styles = await zip.file("word/styles.xml").async("string");
  assert.match(styles, /Fraunces/); assert.match(styles, /Manrope/);
  assert.match(xml, /w:lineRule="auto"/);
  assert.match(xml, /174F49/i); assert.match(xml, /BC9B5D/i);
  // Every drawing is a real client logo, never a screenshot of report content.
  const images = Object.keys(zip.files).filter(n => /^word\/media\/[^/]+\.(png|jpg)$/.test(n));
  assert.equal(images.length, 1); assert.match(xml, /cx="1714500" cy="514350"/);
  assert.ok(textOf(xml).includes("Fictional Harbor Learning Center"));
  assert.ok(textOf(xml).includes(KIT_REVIEW_NOTICE));
  return { xml, text: textOf(xml), tables: tablesOf(xml) };
}
(async () => {
  fs.mkdirSync(out, { recursive: true });
  // Test-only synthetic logo; sharp is not required by production or by the default test.
  // Valid 600x180 PNG built locally using zlib and CRC32, with no network/font/image service.
  const zlib = require("node:zlib");
  function crc32(b) { let c = -1; for (const v of b) { c ^= v; for (let j = 0; j < 8; j++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); } return (c ^ -1) >>> 0; }
  const chunk = (type, b) => { const t = Buffer.from(type), n = Buffer.alloc(4), crc = Buffer.alloc(4); n.writeUInt32BE(b.length); crc.writeUInt32BE(crc32(Buffer.concat([t, b]))); return Buffer.concat([n, t, b, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(600); ihdr.writeUInt32BE(180, 4); ihdr[8] = 8; ihdr[9] = 2;
  const pixels = Buffer.alloc(180 * 1801, 255);
  for (let y = 0; y < 180; y++) {
    pixels[y * 1801] = 0;
    for (let x = 0; x < 600; x++) {
      const ink = (x > 20 && x < 45 && y > 20 && y < 160) || (x > 65 && x < 90 && y > 65 && y < 160) || (x > 120 && x < 570 && ((y > 45 && y < 70) || (y > 100 && y < 115)));
      if (ink) { const p = y * 1801 + 1 + x * 3; pixels[p] = 23; pixels[p + 1] = 79; pixels[p + 2] = 73; }
    }
  }
  const logo = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(pixels)), chunk("IEND", Buffer.alloc(0))]);
  fs.writeFileSync(path.join(out, "fictional-logo.png"), logo);
  const brand = { org: "Fictional Harbor Learning Center", mark: "", launch: true, campaign: "A Place to Learn", primary: "#174F49", accent: "#BC9B5D", logo: "data:image/png;base64," + logo.toString("base64") };
  const title = "A Place to Learn: An Editable Campaign Planning Report for Fictional Harbor Learning Center";
  const info = withInfo({ orgName: brand.org, projectName: brand.campaign, need: "A fictional supplied need.", setup: { version: 1, step: 0, attachments: [], logo: brand.logo, values: { primary: brand.primary, accent: brand.accent, goalStatus: "preliminary" } } });
  const note = "An editable long note preserves its original wording, review context and currency USD 12,345. Additional asks are not commitments. ";
  const rows = Array.from({ length: 24 }, (_, i) => [`Fictional row ${i + 1}`, i + 1, 123456 + i, note.repeat(i === 0 ? 40 : 2) + ` END-NOTE-${i + 1}`, "", "Review", "Unassigned"]);
  const table = { brand, title, subtitle: "Synthetic table with arbitrary columns and long editable notes", cols: [{ label: "Name" }, { label: "Count" }, { label: "Amount USD 1", money: true }, { label: "Notes" }, { label: "Empty" }, { label: "Status" }, { label: "Owner" }], rows };
  const wide = await save("wide-long-notes", await launchWordBlob(table));
  check("arbitrary column order, values, shared USD formatting and long notes intact", () => {
    assert.deepEqual(wide.tables[0][0], table.cols.map(c => launchMoneyText(c.label)));
    assert.deepEqual(wide.tables[0].slice(1), rows.map(row => row.map((v, i) => typeof v === "number" ? table.cols[i].money ? launchMoney(v) : v.toLocaleString("en-US") : launchMoneyText(v))));
    assert.match(wide.xml, /w:orient="landscape"/); assert.match(wide.xml, /w:tblHeader/);
    assert.ok(wide.text.includes("END-NOTE-24")); assert.doesNotMatch(wide.text, /USD 12,345/);
  });
  const blocks = Array.from({ length: 8 }, (_, i) => ({ h: "Editable section " + (i + 1), p: [note.repeat(4), "This paragraph contains a deliberate line break.\nThe second line remains editable."] }));
  const narrative = await save("long-title-narrative", await wordBlob(title, blocks, info));
  check("legacy signature preserves every section/paragraph and line breaks", () => {
    for (const b of blocks) { assert.ok(narrative.text.includes(b.h)); for (const p of b.p) assert.ok(narrative.text.includes(launchMoneyText(p.replace(/\n/g, "")))); }
    assert.match(narrative.xml, /<w:br\/>/); assert.doesNotMatch(narrative.xml, /w:orient="landscape"/);
  });
  const chartRows = setupGiftChartRows(2500000);
  const chartTable = { brand, title: "Suggested gift chart", cols: [{ label: "Gifts" }, { label: "Level", money: true }], rows: chartRows.map(r => [r.gifts ?? "Many", r.level ?? "Under " + launchMoney(r.under ?? 0)]), suggestedGiftChart: { goal: 2500000, rows: chartRows } };
  const setupChart = await save("setup-gift-chart", await launchWordBlob(chartTable));
  check("setup chart uses supplied displayed rows without reseating", () => {
    assert.ok(setupChart.text.includes("The same chart as a pyramid"));
    for (const r of chartRows) assert.ok(setupChart.text.includes(launchMoney(r.value)));
  });
  let reviewed = recordKitVersion(info, 2500000, "Synthetic board review", "fictional-v1", "2026-11-30");
  reviewed = { ...reviewed, need: "Changed synthetic source fact", caseDraft: { source: "deliberately stale", generatedAt: "", document: { title, sections: [{ heading: "Preserved manual case", paras: ["Manual text USD 52,345 [ADD: approved timing]", note.repeat(4)] }] } }, kit: { ...reviewed.kit, actions: [{ id: "a", title: "Review USD 20,000 language", owner: "", due: "", status: "held", notes: "Confidential fictional note [ADD: owner]" }] } };
  const donor = { cptid: 1, name: "Fictional person never printed in coverage", type: "Individual", city: "", email: "", phone: "", stage: "Qualified", solicitor: "", capacity: 0, capacityLabel: "", rating: "", ask: 100000, additionalAsk: true, gifts: [], pledge: { amount: 250000, date: "", years: 1, payments: [{ date: "", amount: 50000 }] }, notes: [], flags: [] };
  const kit = campaignKit(reviewed, 2500000, [donor]);
  const original = JSON.stringify({ info: reviewed, kit, table });
  const board = await save("board-kit", await kitWordBlob(reviewed, kit));
  const caseDoc = await save("case-summary", await kitWordBlob(reviewed, kit, "case"));
  const faqDoc = await save("faqs", await kitWordBlob(reviewed, kit, "faq"));
  check("all board progress values, authoritative chart, full/remaining coverage exact", () => {
    assert.deepEqual(board.tables[0].slice(1).map(r => r[1]), ["goal", "received", "outstanding", "committed", "remaining"].map(k => launchMoney(kit.progress[k])));
    const level = c => c.row.level === null ? `Under ${launchMoney(c.row.under ?? 0)}` : launchMoney(c.row.level);
    const cell = v => typeof v === "number" ? v.toLocaleString("en-US") : v;
    assert.deepEqual(board.tables[4].slice(1), kit.coverage.map(c => [level(c), c.row.gifts ?? "Many", c.row.prospects ?? "Not set", c.committed, c.open].map(cell)));
    assert.deepEqual(board.tables[5].slice(1), kit.coverage.map(c => [level(c), c.giftsRemaining ?? "Not set", c.ratio === null ? "Not set" : `${c.ratio}:1`, c.remainingTarget ?? "Not set", c.open, c.remainingGap ?? "Not set"].map(cell)));
    assert.equal(board.tables[2].length, kit.chart.rows.length + 2);
    kit.chart.rows.forEach((r, i) => assert.deepEqual(board.tables[2][i + 1].slice(0, 5), [r.gifts ?? "Many", r.level === null ? `Under ${launchMoney(r.under ?? 0)}` : launchMoney(r.level), launchMoney(r.value), launchMoney(r.cumulative), r.prospects ?? "—"].map(cell)));
    assert.ok(!board.text.includes(donor.name));
  });
  check("stale/review/manual text, actions and edition boundaries retained", () => {
    for (const doc of [board, caseDoc]) { assert.ok(doc.text.includes("Source facts have changed.")); assert.ok(doc.text.includes("Manual text $52,345 [ADD: approved timing]")); }
    assert.ok(board.text.includes("Latest recorded review: Synthetic board review (2026-11-30)."));
    assert.ok(board.text.includes(`${kit.changes.length} goal or fact fields changed`));
    assert.ok(board.text.includes(`Still needed: ${kit.missing.join(", ")}.`));
    for (const v of nextActionRows(kit.actions)[0]) if (v) assert.ok(board.text.includes(launchMoneyText(v)));
    assert.ok(!caseDoc.text.includes("Frequently asked questions")); assert.ok(!caseDoc.text.includes("Remaining-slot coverage"));
    assert.ok(!faqDoc.text.includes("Preserved manual case")); assert.ok(!faqDoc.text.includes("Next actions"));
    for (const f of kit.faq) for (const doc of [faqDoc, board]) { assert.ok(doc.text.includes(launchMoneyText(f.q))); assert.ok(doc.text.includes(launchMoneyText(f.a))); }
    assert.equal(JSON.stringify({ info: reviewed, kit, table }), original);
  });
  const emptyKit = campaignKit(info, 2500000, []);
  const empty = await save("empty-board-kit", await kitWordBlob(info, emptyKit));
  check("empty board state retains explicit no-actions and no-review notices", () => {
    assert.ok(empty.text.includes("No next actions have been entered.")); assert.ok(empty.text.includes("No kit review version has been recorded."));
  });
  if (process.argv.includes("--render")) {
    for (const file of fs.readdirSync(out).filter(f => f.endsWith(".docx"))) {
      execFileSync("soffice", ["-env:UserInstallation=file://" + path.join(out, "lo-profile"), "--headless", "--convert-to", "pdf", "--outdir", out, path.join(out, file)], { timeout: 120000, stdio: "inherit" });
      const pdf = path.join(out, file.replace(/\.docx$/, ".pdf"));
      const textFile = pdf.replace(/\.pdf$/, ".txt");
      execFileSync("pdftotext", ["-layout", pdf, textFile], { timeout: 30000 });
      const pages = fs.readFileSync(textFile, "utf8").split("\f").filter(t => t.trim());
      check(file + ": actual rendered page footer on every page", () => {
        assert.ok(pages.length > 0);
        for (const page of pages) { assert.ok(page.includes("Powered by Catapult Launch")); assert.ok(page.includes("catapultfr.com")); }
        if (/wide-long-notes|long-title-narrative|board-kit/.test(file)) assert.ok(pages.length > 1);
      });
      if (file === "wide-long-notes.docx") {
        const rendered = fs.readFileSync(textFile, "utf8");
        for (let i = 1; i <= 24; i++) assert.ok(rendered.replace(/\s/g, "").includes(`END-NOTE-${i}`));
        assert.ok(pages.filter(p => p.includes("Count") && p.includes("Amount")).length > 1, "table header repeats across pages");
      }
      console.log("RENDER " + file + ": " + pages.length + " pages");
    }
    fs.rmSync(path.join(out, "lo-profile"), { recursive: true, force: true });
  }
  fs.writeFileSync(path.join(out, "result.json"), JSON.stringify({ passed: true, checks, rendered: process.argv.includes("--render"), source: "actual reusable Word owners", data: "fictional only" }, null, 2));
  console.log(`${checks}/${checks} Word owner regressions passed`);
  console.log(`Artifacts: ${out}`);
})().catch(error => { console.error(error); process.exitCode = 1; });
