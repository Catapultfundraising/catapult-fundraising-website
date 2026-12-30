import { preserveWorkbookText, sanitizeXlsxText } from "@/lib/brand-xlsx-text";
import ExcelJS from "exceljs";
import { LOGO_URL, LOGO_ASPECT } from "@/lib/jag-brand-pdf";
import { FIRM_EMAIL, FIRM_PHONE } from "@/lib/constants";

export type ColKind = "text" | "usd" | "num" | "pct";
export interface ExportCol { label: string; kind?: ColKind }
export interface ExportSection { heading?: string; rows: (string | number | null)[][] }

const NAVY = "FF15212E", BRASS = "FFB28C46", CREAM = "FFF1ECE0", WHITE = "FFFFFFFF";
const FMT: Record<ColKind, string | undefined> = { text: undefined, usd: '"$"#,##0', num: "#,##0", pct: '0.0"%"' };

let logoCache: Buffer | null = null;
async function logo(): Promise<Buffer | null> {
  if (logoCache) return logoCache;
  try { logoCache = Buffer.from(await (await fetch(LOGO_URL)).arrayBuffer()); } catch { return null; }
  return logoCache;
}

// Branded workbook: logo, navy title bar, gold rule, navy header row,
// cream banding, money formats, frozen header, tagline footer.
/** Excel-safe sheet name: no \\ / ? * [ ] : or apostrophes (an apostrophe breaks the print-titles defined name and
 *  makes Excel offer to "repair" the file), max 31 chars, never blank, unique within the workbook. */
export function safeSheetName(name: string, taken: Set<string> = new Set()) {
  const base = (name.replace(/[\\/?*[\]:'\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim() || "Sheet").slice(0, 31).trim();
  let n = base, i = 2;
  while (taken.has(n.toLowerCase())) { const suf = ` (${i++})`; n = base.slice(0, 31 - suf.length).trim() + suf; }
  taken.add(n.toLowerCase());
  return n;
}
/** Strip characters that are illegal in XML 1.0 (control chars, lone surrogates); they corrupt the shared strings part. */
export const xmlSafe = (v: unknown) => typeof v === "string" ? sanitizeXlsxText(v) : v;

/** ExcelJS writes `editAs` on <xdr:oneCellAnchor> (the logo), which the OOXML schema only allows on twoCellAnchor.
 *  Strict readers reject it and some Excel builds offer to "repair" the file, so strip it before download. */
export async function finalizeXlsx(buf: Buffer | ArrayBuffer): Promise<Buffer> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(buf);
  for (const name of Object.keys(zip.files).filter((n) => /^xl\/drawings\/drawing\d+\.xml$/.test(n))) {
    const xml = await zip.file(name)!.async("string");
    const fixed = xml.replace(/<xdr:oneCellAnchor editAs="[^"]*">/g, "<xdr:oneCellAnchor>");
    if (fixed !== xml) zip.file(name, fixed);
  }
  // Literal CR/CRLF in XML text is normalized to LF by XML readers. Character
  // references retain the original note's carriage returns as well as newlines.
  for (const name of Object.keys(zip.files).filter((n) => n === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(n))) {
    const xml = await zip.file(name)!.async("string");
    if (xml.includes("\r")) zip.file(name, xml.replace(/\r/g, "&#13;"));
  }
  return Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
}

export interface BrandedXlsxOptions {
  title: string; subtitle: string; client: string; cols: ExportCol[]; sections: ExportSection[]; notes?: string[];
  /** Extra plain sheets (navy header row, cream banding) after the main one. */
  extraSheets?: { name: string; cols: ExportCol[]; rows: (string | number | null)[][] }[];
  /** Optional client edition; absent for every existing live dashboard. No Catapult logo/network fetch. */
  presentation?: { primary: string; accent: string; ink: string; logo?: string; logoSize: { width: number; height: number }; currency: string; currencySymbol?: string; moneyFormat?: string; attribution: string };
}

export async function buildBrandedWorkbook(opts: BrandedXlsxOptions): Promise<ExcelJS.Workbook> {
  const client = opts.presentation;
  const NAVY = client ? `FF${client.primary.slice(1).toUpperCase()}` : "FF15212E";
  const BRASS = client ? `FF${client.accent.slice(1).toUpperCase()}` : "FFB28C46";
  const WHITE = client ? `FF${client.ink.slice(1).toUpperCase()}` : "FFFFFFFF";
  const wb = new ExcelJS.Workbook();
  wb.creator = client ? "Catapult Launch" : "Catapult Fundraising";
  const taken = new Set<string>();
  const ws = wb.addWorksheet(safeSheetName(opts.title, taken), { views: [{ state: "frozen", ySplit: 5, showGridLines: false }] });
  const n = Math.max(opts.cols.length, 4);
  const img = client ? null : await logo();
  ws.getRow(1).height = 40;
  if (img) {
    const id = wb.addImage({ buffer: img as unknown as ExcelJS.Buffer, extension: "png" });
    ws.addImage(id, { tl: { col: 0, row: 0.15 }, ext: { width: 30 * LOGO_ASPECT * 1.3, height: 30 * 1.3 } });
  }
  if (client?.logo) {
    const id = wb.addImage({ base64: client.logo, extension: client.logo.startsWith("data:image/jpeg") ? "jpeg" : "png" });
    ws.addImage(id, { tl: { col: 0, row: 0 }, ext: client.logoSize });
    ws.getRow(1).height = Math.max(40, client.logoSize.height * 0.75 + 6);
  }
  const put = (r: number, text: string, font: Partial<ExcelJS.Font>, fill?: string, height?: number) => {
    ws.mergeCells(r, 1, r, n);
    const c = ws.getCell(r, 1);
    c.value = xmlSafe(text) as string; c.font = { name: client ? "Arial" : "Calibri", ...font };
    c.alignment = { vertical: "middle", wrapText: true };
    if (fill) c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
    if (height) ws.getRow(r).height = height;
  };
  put(2, opts.title, { size: 16, bold: true, color: { argb: WHITE } }, NAVY, 28);
  put(3, opts.subtitle, { size: 10, italic: true, color: { argb: NAVY } }, CREAM, 18);
  ws.getRow(4).height = 4;
  for (let i = 1; i <= n; i++) ws.getCell(4, i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRASS } };
  const head = ws.getRow(5);
  opts.cols.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.value = xmlSafe(c.label) as string;
    cell.font = { ...(client ? { name: "Arial" } : {}), bold: true, color: { argb: WHITE }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    cell.alignment = { vertical: "middle", horizontal: c.kind && c.kind !== "text" ? "right" : "left", wrapText: true, ...(client ? { indent: 1 } : {}) };
  });
  head.height = 22;
  let r = 6, band = 0;
  for (const s of opts.sections) {
    if (s.heading) {
      ws.mergeCells(r, 1, r, n);
      const c = ws.getCell(r, 1);
      c.value = xmlSafe(s.heading) as string; c.font = { bold: true, size: 11, color: { argb: NAVY } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRASS } };
      ws.getRow(r).height = 20; r++; band = 0;
    }
    for (const row of s.rows) {
      opts.cols.forEach((col, i) => {
        const cell = ws.getCell(r, i + 1);
        cell.value = (xmlSafe(row[i] ?? "") as string | number);
        const f = FMT[col.kind ?? "text"];
        if (f && typeof row[i] === "number") cell.numFmt = client && col.kind === "usd" ? client.moneyFormat ?? `"${client.currency}" #,##0` : f;
        if (band % 2) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CREAM } };
        cell.border = { bottom: { style: "thin", color: { argb: "FFD6CDBA" } } };
        cell.font = { ...(client ? { name: "Arial" } : {}), size: 10, color: { argb: client ? "FF0E1E31" : NAVY } };
        if (client) cell.alignment = { vertical: "top", wrapText: true, horizontal: typeof row[i] === "number" ? "right" : "left", indent: 1 };
      });
      r++; band++;
    }
  }
  r++;
  for (const note of opts.notes ?? []) { put(r, note, { size: 9, italic: true, color: { argb: "FF5A6675" } }); r++; }
  if (!client) put(r + 1, `Growing your donor base at every stage of the giving journey  ·  catapultfr.com · ${FIRM_PHONE} · ${FIRM_EMAIL}`, { size: 9, bold: true, color: { argb: BRASS } }, NAVY, 20);
  opts.cols.forEach((c, i) => {
    let w = c.label.length + (client ? 3 : 0);
    for (const s of opts.sections) for (const row of s.rows.slice(0, 400)) {
      const rendered = client && c.kind === "usd" && typeof row[i] === "number"
        ? `${client.currencySymbol ?? client.currency}${client.currencySymbol ? "" : " "}${Math.round(Number(row[i])).toLocaleString("en-US")}` : String(row[i] ?? "");
      w = Math.max(w, client ? rendered.length + 3 : rendered.length + (c.kind === "usd" ? 4 : 0));
    }
    ws.getColumn(i + 1).width = Math.min(48, Math.max(10, w + 2));
  });
  ws.pageSetup = { orientation: opts.cols.length > 6 ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "5:5" };
  if (client) {
    const textWidth = Array.from({ length: n }, (_, i) => ws.getColumn(i + 1).width || 10).reduce((sum, width) => sum + width, 0);
    ws.getRow(2).height = Math.max(28, Math.ceil(opts.title.length * 1.6 / Math.max(1, textWidth)) * 21);
    ws.getRow(3).height = Math.max(18, Math.ceil(opts.subtitle.length / Math.max(1, textWidth)) * 15);
    ws.pageSetup = { ...ws.pageSetup, paperSize: 1 as ExcelJS.PaperSize, printTitlesRow: "1:5", printArea: `A1:${ws.getColumn(n).letter}${ws.rowCount}`, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.6, header: 0.2, footer: 0.25 } };
    ws.headerFooter = { oddFooter: `&L${client.attribution}&RPage &P of &N`, evenFooter: `&L${client.attribution}&RPage &P of &N`, firstFooter: `&L${client.attribution}&RPage &P of &N` };
    for (let row = 6; row <= ws.rowCount; row++) {
      let lines = 1;
      ws.getRow(row).eachCell((cell, i) => { const width = ws.getColumn(i).width || 18; lines = Math.max(lines, ...String(cell.value ?? "").split("\n").map(text => Math.ceil(text.length / Math.max(1, width - 5)))); });
      ws.getRow(row).height = Math.min(409, Math.max(18, lines * 13 + 4));
    }
  }
  for (const x of opts.extraSheets ?? []) {
    const sh = wb.addWorksheet(safeSheetName(x.name, taken), { views: [{ state: "frozen", ySplit: 1, showGridLines: false }] });
    const h = sh.getRow(1);
    x.cols.forEach((c, i) => {
      const cell = h.getCell(i + 1);
      cell.value = xmlSafe(c.label) as string; cell.font = { ...(client ? { name: "Arial" } : {}), bold: true, color: { argb: WHITE }, size: 10 };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
      cell.alignment = { vertical: "middle", wrapText: true };
    });
    h.height = 22;
    x.rows.forEach((row, ri) => x.cols.forEach((col, i) => {
      const cell = sh.getCell(ri + 2, i + 1);
      cell.value = xmlSafe(row[i] ?? "") as string | number;
      const f = FMT[col.kind ?? "text"]; if (f && typeof row[i] === "number") cell.numFmt = client && col.kind === "usd" ? client.moneyFormat ?? `"${client.currency}" #,##0` : f;
      if (ri % 2) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CREAM } };
      cell.font = { size: 10, color: { argb: NAVY } }; cell.alignment = { vertical: "top", wrapText: true };
    }));
    x.cols.forEach((c, i) => { let w = c.label.length; for (const r of x.rows.slice(0, 400)) w = Math.max(w, String(r[i] ?? "").length); sh.getColumn(i + 1).width = Math.min(60, Math.max(10, w + 2)); });
  }
  preserveWorkbookText(wb);
  return wb;
}

/** Existing server exports retain their original finalized Buffer contract. */
export async function buildBrandedXlsx(opts: BrandedXlsxOptions): Promise<Buffer> {
  const wb = await buildBrandedWorkbook(opts);
  return finalizeXlsx(await wb.xlsx.writeBuffer());
}

/** Browser-safe finalization, including the same OOXML logo repair as server downloads. */
export async function brandedWorkbookBytes(wb: ExcelJS.Workbook): Promise<ArrayBuffer> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(await wb.xlsx.writeBuffer());
  for (const name of Object.keys(zip.files).filter(n => /^xl\/drawings\/drawing\d+\.xml$/.test(n))) {
    const xml = await zip.file(name)!.async("string");
    zip.file(name, xml.replace(/<xdr:oneCellAnchor editAs="[^"]*">/g, "<xdr:oneCellAnchor>"));
  }
  return zip.generateAsync({ type: "arraybuffer", compression: "DEFLATE" });
}
