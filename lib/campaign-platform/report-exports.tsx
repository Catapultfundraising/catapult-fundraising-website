import { LAUNCH_CURRENCY, LAUNCH_MONEY_FORMAT, launchMoney, launchMoneyText } from "./us-currency";
// Launch-only presentation adapters. Shared owners retain their existing defaults for live dashboards.
import React from "react";
import type { Cell, ExportTable } from "@/lib/demo-dashboard/export";
import { POWERED_BY, safeColor, safeLogo } from "./onboarding";
import { contrastInk, logoDimensions } from "./report-brand";

const normalizeTable = (t: ExportTable): ExportTable => ({ ...t, title: launchMoneyText(t.title), subtitle: t.subtitle && launchMoneyText(t.subtitle), brand: t.brand && { ...t.brand, org: launchMoneyText(t.brand.org), campaign: t.brand.campaign && launchMoneyText(t.brand.campaign), currency: LAUNCH_CURRENCY }, cols: t.cols.map(c => ({ ...c, label: launchMoneyText(c.label) })), rows: t.rows.map(r => r.map(v => typeof v === "string" ? launchMoneyText(v) : v)) });

const fmtCell = (v: Cell, money?: boolean) => (typeof v === "number" && money ? launchMoney(v) : typeof v === "number" ? v.toLocaleString("en-US") : v);

export async function launchXlsxBlob(t: ExportTable): Promise<Blob> {
  t = normalizeTable(t);
  const { buildBrandedWorkbook, brandedWorkbookBytes } = await import("@/lib/jag-brand-xlsx");
  const brand = t.brand!;
  const primary = safeColor(brand.primary), accent = safeColor(brand.accent, "#B28C46");
  const wb = await buildBrandedWorkbook({
    title: `${brand.org} - ${t.title}`,
    subtitle: [brand.campaign, t.subtitle].filter(Boolean).join(" · "),
    client: brand.org,
    cols: t.cols.map(c => ({ label: c.label, kind: c.money ? "usd" : "text" })),
    sections: [{ rows: t.rows }],
    presentation: { primary, accent, ink: contrastInk(primary), logo: safeLogo(brand.logo), logoSize: logoDimensions(brand.logo), currency: LAUNCH_CURRENCY, moneyFormat: LAUNCH_MONEY_FORMAT, currencySymbol: "$", attribution: POWERED_BY },
  });
  return new Blob([await brandedWorkbookBytes(wb)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/** Setup passes the displayed seating owner's rows, not a second chart calculator. */
export async function suggestedGiftChartPdfBlob(t: ExportTable): Promise<Blob> {
  t = normalizeTable(t);
  const { pdf, Font } = await import("@react-pdf/renderer");
  const { GiftChartReport, registerGiftChartReportFonts } = await import("@/lib/gift-chart-report");
  registerGiftChartReportFonts(Font);
  const { summarizeGiftChartRows } = await import("@/lib/gift-chart-report-data");
  const brand = t.brand!, supplied = t.suggestedGiftChart!;
  // The displayed owner clamps supported goals. Its final cumulative is the authoritative displayed goal.
  const chart = summarizeGiftChartRows(supplied.rows[supplied.rows.length - 1]?.cumulative ?? supplied.goal, supplied.rows);
  return pdf(<GiftChartReport chart={chart} org={brand.org} preparedOn={new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })} brand={{ logo: safeLogo(brand.logo), campaign: brand.campaign, primary: safeColor(brand.primary), accent: safeColor(brand.accent, "#B28C46"), currency: LAUNCH_CURRENCY }} />).toBlob();
}

/** Launch tables use the live dashboard print kit; data and column order belong to the caller. */
export async function launchPdfBlob(t: ExportTable): Promise<Blob> {
  t = normalizeTable(t);
  const { pdf, Font, Document, Page, Text, View } = await import("@react-pdf/renderer");
  const { registerBrandFonts, bs, BrandHeader, BrandFooter, preparedOn } = await import("@/lib/wcbhc-brand-pdf");
  registerBrandFonts(Font);
  const brand = t.brand!, primary = safeColor(brand.primary), accent = safeColor(brand.accent, "#B28C46");
  const presentation = { primary, accent, logo: safeLogo(brand.logo), attribution: POWERED_BY };
  const cell = { flex: 1, minWidth: 0 };
  return pdf(<Document title={`${brand.org} - ${t.title}`} author={brand.org}>
    <Page size="LETTER" orientation={t.cols.length > 6 ? "landscape" : "portrait"} style={bs.page}>
      <View fixed>
        <BrandHeader client={brand.org} presentation={presentation} />
        {brand.campaign && <Text style={bs.eyebrow}>{brand.campaign}</Text>}
        <Text style={[bs.title, { color: primary }]}>{t.title}</Text>
        <Text style={[bs.meta, { marginBottom: 12 }]}>{[t.subtitle, preparedOn()].filter(Boolean).join(" · ")}</Text>
        <View style={[bs.thead, { backgroundColor: primary }]}>{t.cols.map((c, i) => <Text key={i} style={[bs.th, cell, { color: contrastInk(primary), textAlign: c.money ? "right" : "left" }]}>{c.label}</Text>)}</View>
      </View>
      {t.rows.map((r, ri) => <View key={ri} style={ri % 2 ? bs.trAlt : bs.tr}>{t.cols.map((c, ci) => <Text key={ci} style={[bs.td, cell, { textAlign: c.money ? "right" : "left" }]}>{typeof r[ci] === "number" && c.money ? launchMoney(Number(r[ci])) : String(fmtCell(r[ci] ?? "", c.money))}</Text>)}</View>)}
      <BrandFooter presentation={presentation} />
    </Page>
  </Document>).toBlob();
}

