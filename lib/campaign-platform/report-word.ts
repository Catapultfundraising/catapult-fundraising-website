import type { ExportTable, ExportBrand, Cell } from "@/lib/demo-dashboard/export";
import type { CampaignInfo } from "./campaign-info";
import type { GiftChart } from "@/lib/gift-chart";
import { formatShare } from "@/lib/gift-chart";
import { summarizeGiftChartRows } from "@/lib/gift-chart-report-data";
import { clientBrand, POWERED_BY, safeColor, safeLogo } from "./onboarding";
import { contrastInk, logoDimensions } from "./report-brand";
import { KIT_REVIEW_NOTICE } from "./campaign-kit";
import { narrativeParagraphs } from "./narrative-paragraphs";
import { launchMoney, launchMoneyText } from "./us-currency";

/** Pure, editable Word presentation. Callers retain download authorization and data ownership. */
export async function createWordReport(brand: ExportBrand) {
  const d = await import("docx");
  const primary = safeColor(brand.primary).slice(1), accent = safeColor(brand.accent, "#B28C46").slice(1);
  const children: (InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>)[] = [];
  let landscape = false;
  const text = (value: string | number) => launchMoneyText(String(value));
  const para = (value: string, small = false) => new d.Paragraph({
    alignment: d.AlignmentType.LEFT,
    spacing: { after: 180, line: 360, lineRule: d.LineRuleType.AUTO },
    children: text(value).split(/\r?\n/).map((line, i) => new d.TextRun({ text: line, ...(i ? { break: 1 } : {}), size: small ? 17 : 22 })),
  });
  const api = {
    paragraph(value: string, small = false) { for (const part of narrativeParagraphs(value)) children.push(para(part, small)); },
    heading(value: string) {
      children.push(new d.Paragraph({ heading: d.HeadingLevel.HEADING_2, keepNext: true,
        spacing: { before: 280, after: 120, line: 276, lineRule: d.LineRuleType.AUTO },
        children: [new d.TextRun({ text: text(value), font: "Fraunces", color: accent, bold: true })] }));
    },
    section(title: string, review = true) {
      const pageBreakBefore = children.length > 0;
      const logo = safeLogo(brand.logo);
      if (logo) children.push(new d.Paragraph({ pageBreakBefore, keepNext: true,
        spacing: { after: 160, line: 240, lineRule: d.LineRuleType.AUTO },
        children: [new d.ImageRun({ type: logo.startsWith("data:image/jpeg") ? "jpg" : "png",
          data: Uint8Array.from(atob(logo.split(",")[1]), c => c.charCodeAt(0)), transformation: logoDimensions(logo) })] }));
      children.push(new d.Paragraph({ pageBreakBefore: !logo && pageBreakBefore, heading: d.HeadingLevel.TITLE, keepNext: true,
        spacing: { before: 120, after: 200, line: 276, lineRule: d.LineRuleType.AUTO },
        children: [new d.TextRun({ text: text(title), font: "Fraunces", color: primary })] }));
      children.push(new d.Paragraph({ spacing: { after: 240, line: 240, lineRule: d.LineRuleType.AUTO },
        border: { bottom: { color: accent, size: 12, space: 8, style: d.BorderStyle.SINGLE } },
        children: [new d.TextRun({ text: text([brand.org, brand.campaign].filter(Boolean).join(" · ")), font: "Manrope", size: 19, color: "5A6675" })] }));
      if (brand.mark) api.paragraph(brand.mark, true);
      api.paragraph(new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) + " · Draft for review", true);
      if (review) api.paragraph(KIT_REVIEW_NOTICE, true);
    },
    table(cols: { label: string; money?: boolean }[], rows: Cell[][]) {
      if (!cols.length) { api.paragraph("No columns have been selected."); return; }
      if (cols.length > 6) landscape = true;
      // Give genuinely long free-text cells room without inspecting/recomputing their data.
      // The grid and cell percentages share the same weights in Word and Writer.
      const weights = cols.map((_, ci) => rows.some(row => String(row[ci] ?? "").length > 120) ? 5 : 1);
      const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
      const columnWidths = weights.map(weight => Math.round((cols.length > 6 ? 14040 : 10440) * weight / totalWeight));
      const makeRow = (values: Cell[], header: boolean) => new d.TableRow({
        tableHeader: header,
        // Body rows may span pages: long editable notes must never be clipped.
        cantSplit: header,
        children: cols.map((col, ci) => new d.TableCell({
          width: { size: 100 * weights[ci] / totalWeight, type: d.WidthType.PERCENTAGE },
          shading: header ? { fill: primary } : undefined,
          margins: { top: 90, bottom: 90, left: 100, right: 100 },
          children: [new d.Paragraph({
            alignment: col.money ? d.AlignmentType.RIGHT : d.AlignmentType.LEFT,
            spacing: { after: 0, line: 276, lineRule: d.LineRuleType.AUTO },
            children: text(typeof values[ci] === "number" ? col.money ? launchMoney(Number(values[ci])) : Number(values[ci]).toLocaleString("en-US") : values[ci] ?? "")
              .split(/\r?\n/).map((line, i) => new d.TextRun({ text: line, ...(i ? { break: 1 } : {}), bold: header, size: 19, color: header ? contrastInk("#" + primary).slice(1) : primary })),
          })],
        })),
      });
      children.push(new d.Table({ width: { size: 100, type: d.WidthType.PERCENTAGE }, columnWidths, layout: d.TableLayoutType.FIXED,
        rows: [makeRow(cols.map(c => c.label), true), ...rows.map(row => makeRow(row, false))] }));
      children.push(new d.Paragraph({ spacing: { after: 100 } }));
    },
    async blob(title: string) {
      return d.Packer.toBlob(new d.Document({ title: text(title), creator: brand.org,
        styles: { default: { document: { run: { font: "Manrope", size: 22, color: primary },
          paragraph: { spacing: { after: 180, line: 320, lineRule: d.LineRuleType.AUTO } } } },
          paragraphStyles: [
            { id: "Title", name: "Title", basedOn: "Normal", next: "Normal", run: { font: "Fraunces", size: 44, color: primary }, paragraph: { keepNext: true, spacing: { line: 276, lineRule: d.LineRuleType.AUTO } } },
            { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", run: { font: "Fraunces", size: 27, color: accent, bold: true }, paragraph: { keepNext: true, spacing: { line: 276, lineRule: d.LineRuleType.AUTO } } },
          ] },
        sections: [{ properties: { page: { size: { width: 12240, height: 15840, orientation: landscape ? d.PageOrientation.LANDSCAPE : d.PageOrientation.PORTRAIT },
          margin: { top: 900, bottom: 1000, left: 900, right: 900, footer: 450 } } },
          footers: { default: new d.Footer({ children: [new d.Paragraph({ alignment: d.AlignmentType.CENTER,
            spacing: { after: 0, line: 240, lineRule: d.LineRuleType.AUTO },
            children: [new d.TextRun({ text: POWERED_BY + " · Page ", font: "Manrope", size: 16 }),
              new d.TextRun({ children: [d.PageNumber.CURRENT], size: 16 })] })] }) },
          children }] }));
    },
  };
  return api;
}

/** Same authoritative supplied chart, expressed as editable tables rather than an image. */
export function appendWordGiftChart(report: Awaited<ReturnType<typeof createWordReport>>, chart: GiftChart) {
  report.section(`Suggested Gift Chart for ${launchMoney(chart.goal)}`);
  report.paragraph(`To raise ${launchMoney(chart.goal)} you need roughly ${chart.totalGifts.toLocaleString("en-US")} named gifts, about ${chart.totalProspects.toLocaleString("en-US")} qualified prospects to produce them, and many smaller gifts to finish. The largest ten gifts carry ${formatShare(chart.topTenShare)} of the goal, which is why campaigns are won or lost in the quiet phase.`);
  report.table([{ label: "Named gifts needed" }, { label: "Prospects to identify" }, { label: "Lead gift", money: true }, { label: "Top ten gifts" }], [[chart.totalGifts, chart.totalProspects, chart.leadGift, formatShare(chart.topTenShare)]]);
  const tierNotes = new Map<number, string>();
  chart.tiers.forEach(tier => {
    if (tier.tier === "many") return;
    let last = -1;
    chart.rows.forEach((row, i) => { if (row.tier === tier.tier) last = i; });
    if (last >= 0 && tier.gifts) tierNotes.set(last, `${formatShare(tier.shareOfGoal)} of goal from ${tier.gifts} gifts at ${launchMoney(tier.value)}`);
  });
  const level = (r: GiftChart["rows"][number]) => r.level === null ? `Under ${launchMoney(r.under ?? 0)}` : launchMoney(r.level);
  report.heading("The chart");
  report.table([{ label: "Gifts" }, { label: "Gift level" }, { label: "Value", money: true }, { label: "Cumulative", money: true }, { label: "Prospects" }, { label: "Giving tier totals" }],
    [...chart.rows.map((r, i) => [r.gifts ?? "Many", level(r), r.value, r.cumulative, r.prospects ?? "—", r.tier === "many" ? `${formatShare(r.shareOfGoal)} of goal from many smaller gifts` : tierNotes.get(i) || ""]),
      [`${chart.totalGifts.toLocaleString("en-US")} +`, "many", chart.goal, "100% of goal", chart.totalProspects, `${chart.totalGifts.toLocaleString("en-US")} named gifts for ${launchMoney(chart.namedTotal)}`]]);
  report.paragraph(`Gift levels are round numbers, so the named levels stop just short of the goal. The closing line of many smaller gifts carries the last ${launchMoney(chart.manyValue)} and completes the campaign. Prospects are shown at three qualified prospects per gift, because not every prospect gives at the level or on the timeline you need.`, true);
  report.section("The same chart as a pyramid");
  report.paragraph("Editable tier table — the same data as the pyramid. Each row is one gift level; gift counts and the percentage show the number of gifts needed and how much of the goal that level carries.", true);
  report.table([{ label: "Gifts" }, { label: "Gift level" }, { label: "Value", money: true }, { label: "Share of goal" }], chart.rows.map(r => [r.gifts ?? "Many", level(r), r.value, formatShare(r.shareOfGoal)]));
}

export async function launchWordBlob(t: ExportTable): Promise<Blob> {
  const report = await createWordReport(t.brand ?? clientBrand(undefined, "Campaign"));
  if (t.suggestedGiftChart) {
    const supplied = t.suggestedGiftChart;
    // Match the PDF adapter's authoritative final cumulative; never rebuild or reseat.
    appendWordGiftChart(report, summarizeGiftChartRows(supplied.rows[supplied.rows.length - 1]?.cumulative ?? supplied.goal, supplied.rows));
  } else {
    report.section(t.title);
    if (t.subtitle) report.paragraph(t.subtitle);
    report.table(t.cols, t.rows);
  }
  return report.blob(`${t.brand?.org || "Campaign"} - ${t.title}`);
}

/** Compatibility owner for existing narrative downloads. */
export async function wordBlob(title: string, blocks: { h?: string; p: string[] }[], info?: CampaignInfo): Promise<Blob> {
  const report = await createWordReport(clientBrand(info, info?.orgName || "Campaign"));
  report.section(title);
  for (const block of blocks) {
    if (block.h) report.heading(block.h);
    for (const p of block.p) report.paragraph(p);
  }
  return report.blob(title);
}
