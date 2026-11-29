// Catapult brand colours: navy #0E1E31, brass #B28C46, slate #5A6675, rule #DCE1E7.
// Browser-side Excel/PDF downloads for the fictional sample dashboard. No server calls.
import { authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";
import { POWERED_BY, safeColor, safeLogo } from "@/lib/campaign-platform/onboarding";
import { DEMO_ORG_LABEL } from "./data";

export const SAMPLE_MARK = "SAMPLE - fictional demo data";
export type Cell = string | number;
/** brand overrides the sample watermark/org for real client dashboards. */
export interface ExportBrand { org: string; mark: string; launch?: boolean; logo?: string; primary?: string; accent?: string; currency?: string; campaign?: string }
export interface ExportTable { brand?: ExportBrand; title: string; subtitle?: string; cols: { label: string; money?: boolean }[]; rows: Cell[][] }

/** Rows of the Excel sheet: watermark and title lines first, then the header and data. Exported for tests. */
export function sheetRows(t: ExportTable): Cell[][] {
  const org = t.brand?.org ?? DEMO_ORG_LABEL, mark = t.brand ? t.brand.mark : SAMPLE_MARK;
  return [...(mark ? [[mark]] : []), [`${org} - ${t.title}`], ...(t.subtitle ? [[t.subtitle]] : []), [], t.cols.map((c) => c.label), ...t.rows];
}

export async function xlsxBlob(t: ExportTable): Promise<Blob> {
  if (t.brand?.launch) return launchXlsxBlob(t);
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet(sheetRows(t));
  const head = (t.brand && !t.brand.mark ? 0 : 1) + 1 + (t.subtitle ? 1 : 0) + 1;
  t.cols.forEach((c, ci) => {
    if (!c.money) return;
    for (let r = 0; r < t.rows.length; r++) {
      const cell = ws[XLSX.utils.encode_cell({ r: head + 1 + r, c: ci })];
      if (cell && typeof cell.v === "number") cell.z = "$#,##0";
    }
  });
  ws["!cols"] = t.cols.map((c) => ({ wch: Math.max(12, c.label.length + 4) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, t.brand ? "Data" : "Sample data");
  const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/** Exact logo aspect ratio, normalized PNG from the setup canvas. */
export function logoDimensions(data?: string): { width: number; height: number } {
 try { const raw = atob((data ?? "").split(",")[1]); if (raw.slice(1,4) === "PNG") { const b = Uint8Array.from(raw.slice(16,24), c => c.charCodeAt(0)); const v = new DataView(b.buffer); const w=v.getUint32(0),h=v.getUint32(4); if(w>0&&h>0) { const scale=Math.min(180/w,60/h);return {width:w*scale,height:h*scale}; } } } catch {} return {width:120,height:40};
}
export async function launchXlsxBlob(t: ExportTable): Promise<Blob> {
 const ExcelJS = (await import("exceljs")).default, wb = new ExcelJS.Workbook(), brand = t.brand!;
 wb.creator = "Catapult Launch";
 const ws = wb.addWorksheet("Campaign report", { pageSetup: { paperSize: 1 as import("exceljs").PaperSize, orientation: t.cols.length>6 ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: {left:0.3,right:0.3,top:0.4,bottom:0.6,header:0.2,footer:0.25} }, headerFooter: { oddFooter: `&L${POWERED_BY}&RPage &P of &N`, evenFooter: `&L${POWERED_BY}&RPage &P of &N` } });
 if (safeLogo(brand.logo)) { const id = wb.addImage({ base64:brand.logo!,extension:"png" }); ws.addImage(id,{tl:{col:0,row:0},ext:logoDimensions(brand.logo)}); }
 for(let r=1;r<=4;r++) ws.getRow(r).height=16;
 ws.addRow([brand.org]); ws.addRow([brand.campaign || t.title]); ws.addRow([t.title]); if(t.subtitle)ws.addRow([t.subtitle]); ws.addRow([]);
 const header=ws.addRow(t.cols.map(c=>c.label));
 const primary=safeColor(brand.primary).slice(1).toUpperCase(), accent=safeColor(brand.accent,"#B28C46").slice(1).toUpperCase();
 [5,6,7].forEach(n=>{ws.getRow(n).font={name:"Arial",size:n===5?16:12,bold:true,color:{argb:`FF${primary}`}};});
 header.eachCell(c=>{c.fill={type:"pattern",pattern:"solid",fgColor:{argb:`FF${primary}`}};c.font={name:"Arial",bold:true,color:{argb:`FF${contrastInk('#'+primary).slice(1)}`}};c.alignment={wrapText:true};});
 for(const row of t.rows) { const r=ws.addRow(row);r.eachCell((c,n)=>{c.font={name:"Arial",size:10};c.alignment={vertical:"top",wrapText:true};c.border={bottom:{style:"hair",color:{argb:"FFDCE1E7"}}};if(t.cols[n-1]?.money&&typeof c.value==="number")c.numFmt=`"${brand.currency || "USD"}" #,##0`;}); }
 ws.columns.forEach((c,n)=>{c.width=Math.min(42,Math.max(18,t.cols[n]?.label.length+4||18,...t.rows.map(r=>Math.min(42,String(r[n]??"").length+2))));});
 for (let n=5;n<=7+(t.subtitle?1:0);n++) { if(t.cols.length>1)ws.mergeCells(n,1,n,t.cols.length);ws.getRow(n).alignment={wrapText:true,vertical:"middle"};ws.getRow(n).height=n===5?30:24; }
 for(let n=header.number+1;n<=ws.rowCount;n++){const r=ws.getRow(n);let lines=1;r.eachCell((c,i)=>{const width=ws.getColumn(i).width||18;lines=Math.max(lines,...String(c.value??"").split("\n").map(s=>Math.ceil(s.length/Math.max(1,width-2))));});r.height=Math.min(409,Math.max(18,lines*13+4));}

 ws.getRow(7).border={bottom:{style:"medium",color:{argb:`FF${accent}`}}};
 ws.pageSetup.printTitlesRow=`1:${header.number}`;
 ws.pageSetup.printArea=`A1:${ws.getColumn(Math.max(1,t.cols.length)).letter}${ws.rowCount}`;
 ws.views=[{state:"frozen",ySplit:header.number}];
 return new Blob([await wb.xlsx.writeBuffer() as ArrayBuffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
export function contrastInk(color: string): string { const c=safeColor(color); const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4); return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?"#0E1E31":"#FFFFFF"; }

const fmtCell = (v: Cell, money?: boolean) => (typeof v === "number" && money ? v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : typeof v === "number" ? v.toLocaleString("en-US") : v);

export async function pdfBlob(t: ExportTable): Promise<Blob> {
  const { pdf, Document, Page, Text, View, Image, StyleSheet } = await import("@react-pdf/renderer");
  const launch = !!t.brand?.launch, primary = launch ? safeColor(t.brand?.primary) : "#0E1E31", accent = launch ? safeColor(t.brand?.accent, "#B28C46") : "#B28C46";
  const ink = contrastInk(primary);
  const s = StyleSheet.create({
    page: { padding: 28, paddingBottom: launch ? 44 : 28, fontSize: 8, fontFamily: "Helvetica", color: "#0E1E31" },
    mark: { position: "absolute", top: 300, left: 60, fontSize: 48, color: "#B28C46", opacity: 0.15, transform: "rotate(-30deg)" },
    band: { backgroundColor: primary, color: ink, padding: 8, marginBottom: 8 },
    row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#DCE1E7", paddingVertical: 3 },
    th: { flexDirection: "row", backgroundColor: primary, color: ink, paddingVertical: 4 },
    cell: { flex: 1, paddingHorizontal: 3 },
  });
  const doc = (
    <Document title={launch ? `${t.brand!.org} - ${t.title}` : `${t.title} (sample)`}>
      <Page size="LETTER" orientation={t.cols.length > 6 ? "landscape" : "portrait"} style={s.page}>
        {!t.brand && <Text fixed style={s.mark}>SAMPLE DATA</Text>}
        {launch && safeLogo(t.brand?.logo) && <Image src={t.brand!.logo!} style={{ ...logoDimensions(t.brand?.logo), objectFit: "contain", marginBottom: 8 }} />}
        <View style={s.band}>
          <Text style={{ fontSize: 7, color: launch ? ink : accent }}>{(t.brand ? t.brand.mark : SAMPLE_MARK).toUpperCase()}</Text>
          <Text style={{ fontSize: 13, marginTop: 2 }}>{t.title}</Text>
          <Text style={{ fontSize: 8, marginTop: 2 }}>{t.brand?.org ?? DEMO_ORG_LABEL}{launch && t.brand?.campaign ? ` · ${t.brand.campaign}` : ""}{t.subtitle ? ` · ${t.subtitle}` : ""}</Text>
        </View>
        <View style={s.th} fixed>{t.cols.map((c, i) => <Text key={i} style={[s.cell, c.money ? { textAlign: "right" } : {}]}>{c.label}</Text>)}</View>
        {t.rows.map((r, ri) => (
          <View key={ri} style={s.row} wrap={false}>{r.map((v, ci) => <Text key={ci} style={[s.cell, t.cols[ci]?.money ? { textAlign: "right" } : {}]}>{String(launch && typeof v === "number" && t.cols[ci]?.money ? v.toLocaleString("en-US", {style:"currency",currency:t.brand?.currency || "USD",maximumFractionDigits:0}) : fmtCell(v, t.cols[ci]?.money))}</Text>)}</View>
        ))}
        <Text fixed style={{ position: "absolute", bottom: 14, left: 28, fontSize: 7, color: "#5A6675" }} render={({ pageNumber, totalPages }) => launch ? `${POWERED_BY} · Page ${pageNumber} of ${totalPages}` : `${t.brand ? t.brand.mark : SAMPLE_MARK}${t.brand && !t.brand.mark ? "" : " · "}Prepared by Catapult Fundraising · Page ${pageNumber} of ${totalPages}`} />
      </Page>
    </Document>
  );
  return pdf(doc).toBlob();
}

export async function downloadTable(t: ExportTable, format: "xlsx" | "pdf") {
  const recheck=await authorizeCampaignDownload();
  const blob = format === "xlsx" ? await xlsxBlob(t) : await pdfBlob(t);
  await recheck();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${t.brand ? "" : "SAMPLE "}${t.title.replace(/[^\w\s-]/g, "")}.${format}`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
