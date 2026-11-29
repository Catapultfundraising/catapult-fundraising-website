// Targeted synthetic regression: npx tsx scripts/test-launch-report-layout.tsx
// Optional actual Excel print verification: PRINT_XLSX=1 EVIDENCE_DIR=<dir> (requires soffice).
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import React from "react";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import { extractText } from "unpdf";
import { pdfBlob, xlsxBlob, logoDimensions, sheetRows, SAMPLE_MARK, type ExportTable } from "../lib/demo-dashboard/export";
import { clientBrand, setupGiftChartRows, POWERED_BY } from "../lib/campaign-platform/onboarding";
import { buildGiftChart } from "../lib/gift-chart";
import { seatGiftChart } from "../lib/demo-dashboard/gift-chart-seating";
import { summarizeGiftChartRows } from "../lib/gift-chart-report-data";
import { withInfo } from "../lib/campaign-platform/campaign-info";
import { GET } from "../app/api/gift-chart-pdf/route";
(globalThis as unknown as { React: typeof React }).React = React;

async function main() {
  const out = process.env.EVIDENCE_DIR || await fs.mkdtemp(path.join(os.tmpdir(), "launch-report-layout-"));
  await fs.mkdir(out, { recursive: true });
  const logo = "data:image/png;base64," + await fs.readFile("scripts/fixtures/campaign-onboarding-logo.png", "base64");
  assert.equal(logoDimensions(logo).width / logoDimensions(logo).height, 3);
  const info = withInfo({ orgName: "Example Community Center", projectName: "Room to Grow", setup: { version: 1, step: 6, logo, attachments: [], values: { primary: "#174D43", accent: "#B28C46", currency: "USD" } } });
  const brand = clientBrand(info, info.orgName);
  for (const goal of [100_000, 2_500_000, 12_345_678, 500_000_000]) {
    const rows = setupGiftChartRows(goal);
    assert.deepEqual(rows, seatGiftChart(goal, []).map(seat => seat.row));
    const chart = summarizeGiftChartRows(goal, rows), original = buildGiftChart(goal);
    assert.deepEqual(chart, original, "all supplied-row summaries match the displayed chart");
    assert.equal(chart.rows, rows, "presentation must retain authoritative supplied rows");
    for (const key of ["goal", "totalGifts", "totalProspects", "namedTotal", "manyValue", "leadGift", "topTenShare", "leadershipShare"] as const) assert.equal(chart[key], original[key], `${goal}: ${key}`);
  }
  // A JPEG SOF header proves non-PNG aspect handling without embedding a fake image.
  const jpeg = "data:image/jpeg;base64," + Buffer.from([0xff,0xd8,0xff,0xc0,0,11,8,0,100,1,44,1,1,0x11,0]).toString("base64");
  const jpegSize = logoDimensions(jpeg); assert.equal(jpegSize.width / jpegSize.height, 3);
  const empty: ExportTable = { brand: { ...brand, logo: undefined }, title: "Empty campaign", cols: [{ label: "Name" }, { label: "Amount", money: true }], rows: [] };
  const emptyPdf = await extractText(new Uint8Array(await (await pdfBlob(empty)).arrayBuffer()), { mergePages: true });
  assert.ok(emptyPdf.text.includes(brand.org) && emptyPdf.text.includes(POWERED_BY));
  assert.ok(!emptyPdf.text.includes("Fictional Prospect"));
  const emptyZip = await JSZip.loadAsync(await (await xlsxBlob(empty)).arrayBuffer());
  assert.ok(!Object.keys(emptyZip.files).some(name => name.startsWith("xl/media/")));
  const landscape: ExportTable = { ...empty, brand: { ...brand, currency: "CAD" }, title: "Wide report", cols: Array.from({ length: 8 }, (_, i) => ({ label: `Column ${i+1}`, money: i === 7 })), rows: [["A", "B", "C", "D", "E", "F", "G", 123456]] };
  const wideWb = new ExcelJS.Workbook(); await wideWb.xlsx.load(new Uint8Array(await (await xlsxBlob(landscape)).arrayBuffer()) as unknown as ExcelJS.Buffer);
  assert.equal(wideWb.worksheets[0].pageSetup.orientation, "landscape");
  assert.equal(wideWb.worksheets[0].getCell(6,8).value, 123456); assert.equal(wideWb.worksheets[0].getCell(6,8).numFmt, '\"CAD\" #,##0');
  const widePdf = new Uint8Array(await (await pdfBlob(landscape)).arrayBuffer());
  const { PDFDocument } = await import("pdf-lib"); const wideDoc = await PDFDocument.load(widePdf);
  assert.ok(wideDoc.getPage(0).getWidth() > wideDoc.getPage(0).getHeight());
  const fullNote = Array.from({ length: 70 }, (_, i) => `Paragraph ${i + 1}: Fictional meeting notes must survive pagination in full without clipping or hiding source text.`).join("\n\n") + " FINAL NOTE SENTINEL";
  const notesPdf = new Uint8Array(await (await pdfBlob({ brand, title: "Meeting notes", cols: [{ label: "Note" }], rows: [[fullNote]] })).arrayBuffer());
  await fs.writeFile(path.join(out, "launch-full-note.pdf"), notesPdf);
  const noteText = await extractText(notesPdf, { mergePages: false });
  assert.ok(noteText.totalPages > 1); assert.ok(noteText.text.join(" " ).includes("FINAL NOTE SENTINEL"));
  for (const page of noteText.text) assert.ok(page.includes(POWERED_BY));
  for (let i = 1; i <= 70; i++) assert.ok(noteText.text.join(" ").includes(`Paragraph ${i}:`));
  const rows = setupGiftChartRows(2_500_000);
  const chartTable: ExportTable = { brand, title: "Suggested Gift Chart", suggestedGiftChart: { goal: 2_500_000, rows }, cols: [{ label: "Gift level", money: true }, { label: "Gifts needed" }, { label: "Prospects needed" }], rows: rows.map(r => [r.level ?? "Smaller gifts", r.gifts ?? "Many", r.prospects ?? "Many"]) };
  const suggested = new Uint8Array(await (await pdfBlob(chartTable)).arrayBuffer());
  await fs.writeFile(path.join(out, "launch-suggested-gift-chart.pdf"), suggested);
  const suggestedText = await extractText(suggested, { mergePages: false });
  assert.equal(suggestedText.totalPages, 2, "client chart must have table then pyramid page");
  for (const page of suggestedText.text) assert.ok(page.includes(POWERED_BY), "permanent attribution on every page");
  assert.ok(suggestedText.text[0].includes("GIVING TIER TOTALS"));
  assert.ok(suggestedText.text[1].includes("The same chart as a pyramid"));
  assert.ok(!suggestedText.text.join(" ").match(/SAMPLE|ILLUSTRATIVE ONLY|Talk it through|Prepared by Catapult/));
  assert.ok(suggestedText.text[0].includes("$2,500,000"));

  const table: ExportTable = { brand, title: "Gift Chart to Prospects - Review", subtitle: "Fictional data · 180 rows", cols: [{ label: "Gift level", money: true }, { label: "Prospect" }, { label: "Stage" }, { label: "Ask", money: true }], rows: Array.from({ length: 180 }, (_, i) => [500000-i*1000, `Fictional Prospect ${i+1} - A&B`, "Cultivation", 500000-i*1000]) };
  const pdf = new Uint8Array(await (await pdfBlob(table)).arrayBuffer());
  await fs.writeFile(path.join(out, "launch-multipage.pdf"), pdf);
  const text = await extractText(pdf, { mergePages: false });
  assert.ok(text.totalPages > 2);
  for (const page of text.text) {
    assert.ok(page.includes(POWERED_BY));
    assert.ok(page.includes(table.title));
    assert.ok(page.includes("PROSPECT"), "repeat table header");
  }
  assert.ok(text.text.join(" ").includes("Fictional Prospect 180"));
  assert.ok(!text.text.join(" ").includes("SAMPLE"));
  const bytes = new Uint8Array(await (await xlsxBlob(table)).arrayBuffer());
  await fs.writeFile(path.join(out, "launch-multipage.xlsx"), bytes);
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);
  const ws = wb.worksheets[0];
  assert.equal(ws.getCell(2,1).value, `${brand.org} - ${table.title}`);
  assert.equal(ws.getCell(2,1).fill.type, "pattern");
  assert.equal(ws.views[0].state, "frozen");
  assert.equal((ws.views[0] as ExcelJS.WorksheetViewFrozen).ySplit, 5);
  assert.equal(ws.pageSetup.fitToHeight, 0);
  assert.equal(ws.pageSetup.printTitlesRow, "1:5");
  assert.ok(ws.headerFooter.oddFooter?.includes(POWERED_BY));
  assert.ok(ws.headerFooter.evenFooter?.includes(POWERED_BY));
  assert.ok(ws.headerFooter.firstFooter?.includes(POWERED_BY));
  for (let ri=0; ri<table.rows.length; ri++) for (let ci=0; ci<table.cols.length; ci++) assert.equal(ws.getCell(ri+6,ci+1).value, table.rows[ri][ci]);
  assert.notDeepEqual(ws.getCell(6,1).fill, ws.getCell(7,1).fill, "cream alternating row banding");
  assert.equal(ws.getCell(6,1).numFmt, '"USD" #,##0');
  if (process.env.PRINT_XLSX === "1") {
    const printed = path.join(out, "printed"); await fs.mkdir(printed, { recursive: true });
    execFileSync("soffice", [`-env:UserInstallation=file://${path.join(out, "office-profile")}`, "--headless", "--convert-to", "pdf", "--outdir", printed, path.join(out, "launch-multipage.xlsx")], { stdio: "pipe" });
    const printText = await extractText(new Uint8Array(await fs.readFile(path.join(printed, "launch-multipage.pdf"))), { mergePages: false });
    assert.ok(printText.totalPages > 2);
    for (const page of printText.text) assert.ok(page.includes(POWERED_BY) && page.includes("Prospect"), "actual printed page repeats attribution and column header");
  }
  const zip = await JSZip.loadAsync(bytes);
  const drawing = await zip.file("xl/drawings/drawing1.xml")!.async("string");
  assert.ok(!drawing.includes("oneCellAnchor editAs"));
  const size = drawing.match(/<xdr:ext cx="(\d+)" cy="(\d+)"/)!;
  assert.equal(Number(size[1])/Number(size[2]), 3);
  const demo = { title: "Demo unchanged", cols: table.cols, rows: [[123, "Fictional", "Sample", 456]] };
  assert.ok(sheetRows(demo)[0].includes(SAMPLE_MARK));
  const demoPdf = new Uint8Array(await (await pdfBlob(demo)).arrayBuffer());
  const demoText = await extractText(demoPdf, { mergePages: true });
  assert.ok(demoText.text.includes("SAMPLE DATA"));
  const demoZip = await JSZip.loadAsync(await (await xlsxBlob(demo)).arrayBuffer());
  assert.ok(!await demoZip.file("xl/worksheets/sheet1.xml")!.async("string").then(s => s.includes(POWERED_BY)));
  const publicResponse = await GET(new Request("https://example.invalid/api/gift-chart-pdf?goal=2500000&org=Example%20Community%20Center"));
  assert.equal(publicResponse.status, 200);
  assert.equal(publicResponse.headers.get("Cache-Control"), "public, max-age=3600");
  const publicBytes = new Uint8Array(await publicResponse.arrayBuffer());
  await fs.writeFile(path.join(out, "public-gift-chart-after.pdf"), publicBytes);
  const publicText = await extractText(publicBytes, { mergePages: true });
  assert.ok(publicText.text.includes("SAMPLE"));
  assert.ok(publicText.text.includes("Talk it through with us"));
  assert.ok(publicText.text.includes("Prepared by Catapult Fundraising"));
  assert.ok(!publicText.text.includes(POWERED_BY));
  assert.equal((await GET(new Request("https://example.invalid/api/gift-chart-pdf?goal=1"))).status, 400);
  await fs.writeFile(path.join(out, "results.json"), JSON.stringify({ suggestedPages: suggestedText.totalPages, generalPdfPages: text.totalPages, xlsxDataRows: table.rows.length, authoritativeGoals: [100000,2500000,12345678,500000000], actualExcelPrintVerified: process.env.PRINT_XLSX === "1", emptyAndWideReports: true, currencyValuesUnchanged: true }, null, 2));
  console.log(`PASS authoritative chart parity, two-page shared chart, multipage branded PDF, exact XLSX source cells/print metadata/logo aspect/title bar/banding/freeze, generic demo + public contracts. Artifacts: ${out}`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
