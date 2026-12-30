import { launchMoneyText } from "@/lib/campaign-platform/us-currency";
// Catapult brand colours: navy #0E1E31, brass #B28C46, slate #5A6675, rule #DCE1E7.
// Browser-side Excel/PDF downloads for the fictional sample dashboard. No server calls.
import { authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";
import { POWERED_BY, safeColor, safeLogo } from "@/lib/campaign-platform/onboarding";
import { contrastInk, logoDimensions } from "@/lib/campaign-platform/report-brand";
export { logoDimensions, contrastInk } from "@/lib/campaign-platform/report-brand";
import type { GiftChartRow } from "@/lib/gift-chart";
import { DEMO_ORG_LABEL } from "./data";

export const SAMPLE_MARK = "SAMPLE - fictional demo data";
export type Cell = string | number;
/** brand overrides the sample watermark/org for real client dashboards. */
export interface ExportBrand { org: string; mark: string; launch?: boolean; logo?: string; primary?: string; accent?: string; currency?: string; campaign?: string }
export interface ExportTable { suggestedGiftChart?: { goal: number; rows: GiftChartRow[] }; brand?: ExportBrand; title: string; subtitle?: string; cols: { label: string; money?: boolean }[]; rows: Cell[][] }

/** Rows of the Excel sheet: watermark and title lines first, then the header and data. Exported for tests. */
export function sheetRows(t: ExportTable): Cell[][] {
  const org = t.brand?.org ?? DEMO_ORG_LABEL, mark = t.brand ? t.brand.mark : SAMPLE_MARK;
  const rows = [...(mark ? [[mark]] : []), [`${org} - ${t.title}`], ...(t.subtitle ? [[t.subtitle]] : []), [], t.cols.map((c) => c.label), ...t.rows];
  return t.brand?.launch ? rows.map(row => row.map(v => typeof v === "string" ? launchMoneyText(v) : v)) : rows;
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

/** Launch uses a scoped adapter; fictional demo exports never load live dashboard owners. */
export async function launchXlsxBlob(t: ExportTable): Promise<Blob> {
  return (await import("@/lib/campaign-platform/report-exports")).launchXlsxBlob(t);
}

const fmtCell = (v: Cell, money?: boolean) => (typeof v === "number" && money ? v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : typeof v === "number" ? v.toLocaleString("en-US") : v);

export async function pdfBlob(t: ExportTable): Promise<Blob> {
  if (t.brand?.launch) {
    const { suggestedGiftChartPdfBlob, launchPdfBlob } = await import("@/lib/campaign-platform/report-exports");
    return t.suggestedGiftChart ? suggestedGiftChartPdfBlob(t) : launchPdfBlob(t);
  }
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

export async function downloadTable(t: ExportTable, format: "xlsx" | "pdf" | "docx") {
  if (format === "docx" && !t.brand?.launch) throw new Error("Editable Word reports are available in Launch.");
  const recheck=await authorizeCampaignDownload();
  const blob = format === "docx" ? await (await import("@/lib/campaign-platform/report-word")).launchWordBlob(t) : format === "xlsx" ? await xlsxBlob(t) : await pdfBlob(t);
  await recheck();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${t.brand ? "" : "SAMPLE "}${t.title.replace(/[^\w\s-]/g, "")}.${format}`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
