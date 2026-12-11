import type { CampaignInfo } from "./campaign-info";
import { type CampaignKit, nextActionRows } from "./campaign-kit";
import { clientBrand } from "./onboarding";
import { launchMoney } from "./us-currency";
import { appendWordGiftChart, createWordReport } from "./report-word";

/** Word twin of kit-pdf: consumes its same supplied projections, never recalculates money/seating. */
export async function kitWordBlob(info: CampaignInfo, kit: CampaignKit, edition: "board" | "case" | "faq" = "board"): Promise<Blob> {
  const brand = clientBrand(info, info.orgName || "Campaign");
  const report = await createWordReport(brand);
  if (edition === "board") {
    report.section("Board campaign kit");
    report.paragraph("Internal board planning copy. Coverage is shown as counts, not a prospect roster. Action owners and notes may be confidential; review before forwarding.");
    report.heading("Campaign progress");
    report.table([{ label: "Measure" }, { label: "Amount", money: true }], [
      ["Campaign goal", kit.progress.goal], ["Cash received", kit.progress.received],
      ["Outstanding pledges", kit.progress.outstanding], ["Total committed", kit.progress.committed],
      ["Remaining to raise", kit.progress.remaining],
    ]);
    report.paragraph(`Committed = cash received + outstanding pledge balances. Other secured funding entered in setup is separate and not added to donor commitments. Proposed asks are not money raised. Goal status: ${info.setup?.values.goalStatus === "preliminary" ? "preliminary" : "approved"}.`, true);
    report.heading("Kit review status");
    report.paragraph(kit.latest ? `Latest recorded review: ${kit.latest.label} (${kit.latest.at}).` : "No kit review version has been recorded.");
    report.paragraph(kit.changes.length ? `${kit.changes.length} goal or fact fields changed since that review.` : kit.latest ? "No goal or fact changes since the latest recorded review." : "Review your goal and facts before recording the first version.");
    report.paragraph(kit.missing.length ? `Still needed: ${kit.missing.join(", ")}.` : "No essential campaign information fields are missing. This does not confirm factual or legal approval.");
    report.heading("In this packet");
    report.paragraph("Case summary, frequently asked questions, authoritative suggested gift chart and pyramid, coverage counts, and next actions. Saved manual narrative is retained, including any visible [ADD: ...] markers.");
  }
  if (edition !== "faq") {
    report.section(kit.caseDoc.title);
    if (kit.staleCase) report.paragraph("Source facts have changed. The saved case text has been preserved and needs review.");
    for (const section of kit.caseDoc.sections) {
      if (section.heading) report.heading(section.heading);
      for (const p of section.paras) report.paragraph(p);
    }
  }
  if (edition !== "case") {
    report.section("Frequently asked questions");
    for (const item of kit.faq) { report.heading(item.q); report.paragraph(item.a); }
  }
  if (edition === "board") {
    appendWordGiftChart(report, kit.chart);
    report.section("Gift-level coverage");
    report.paragraph("Full campaign-plan targets from the displayed gift chart. Committed people and open proposals are counted separately at the existing allocator's assigned level. The same person may have an existing commitment and a reviewed additional ask; these are separate opportunities, not two people. Proposed asks are not commitments.");
    const level = (c: CampaignKit["coverage"][number]) => c.row.level === null ? `Under ${launchMoney(c.row.under ?? 0)}` : launchMoney(c.row.level);
    report.table(["Gift level", "Full-plan gifts", "Full-plan prospects", "Committed people", "Open prospects"].map(label => ({ label })),
      kit.coverage.map(c => [level(c), c.row.gifts ?? "Many", c.row.prospects ?? "Not set", c.committed, c.open]));
    report.paragraph("These are the authoritative full-plan targets, unchanged by campaign progress. The following page shows the distinct remaining need.", true);
    report.section("Remaining-slot coverage");
    report.paragraph("Unfilled gifts = full-plan gifts less committed people at this assigned level, clamped at zero. Remaining prospect target = unfilled gifts × this chart row's prospect-to-gift ratio, rounded up. Remaining gap subtracts each open prospect once, then clamps at zero. Additional asks remain separate from existing commitments. No capacity is treated as willingness.");
    report.table(["Gift level", "Unfilled gifts", "Ratio", "Remaining target", "Open prospects", "Remaining gap"].map(label => ({ label })),
      kit.coverage.map(c => [level(c), c.giftsRemaining ?? "Not set", c.ratio === null ? "Not set" : `${c.ratio}:1`, c.remainingTarget ?? "Not set", c.open, c.remainingGap ?? "Not set"]));
    report.paragraph("Full-plan targets are unchanged. Ratios are planning assumptions, not verified willing donors. The smaller-gifts row has no fixed gift/prospect target and is not assigned a numeric deficit.", true);
    report.section("Next actions");
    if (!kit.actions.length) report.paragraph("No next actions have been entered. Owners are unassigned and dates are not set until your team enters them.");
    nextActionRows(kit.actions).forEach((a, i) => {
      report.heading(`${i + 1}. ${a[0]}`);
      report.paragraph(`Owner: ${a[1]} · Due: ${a[2]} · Status: ${a[3]}`, true);
      if (a[4]) report.paragraph(a[4]);
    });
  }
  return report.blob(`${brand.org} - ${edition === "board" ? "Board campaign kit" : edition === "case" ? "Case summary" : "FAQs"}`);
}
