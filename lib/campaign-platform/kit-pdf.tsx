import React from "react";
import { narrativeParagraphs } from "./narrative-paragraphs";
import { Document, Page, Text, View, Font, pdf } from "@react-pdf/renderer";
import type { CampaignInfo } from "./campaign-info";
import { type CampaignKit, KIT_REVIEW_NOTICE, nextActionRows } from "./campaign-kit";
import { clientBrand, POWERED_BY } from "./onboarding";
import { launchMoney, launchMoneyText } from "./us-currency";
import { bs, BrandHeader, BrandFooter, registerBrandFonts, preparedOn } from "@/lib/wcbhc-brand-pdf";
import { GiftChartReportPages } from "@/lib/gift-chart-report";
import { contrastInk } from "./report-brand";

/** Same print-kit owner as Launch/dashboard table reports; never recalculates seating. */
export async function kitPdfBlob(info: CampaignInfo, kit: CampaignKit, edition: "board" | "case" | "faq" = "board"): Promise<Blob> {
  registerBrandFonts(Font);
  const brand = clientBrand(info, info.orgName || "Campaign");
  const presentation = { logo: brand.logo, primary: brand.primary, accent: brand.accent, attribution: POWERED_BY };
  const notice = <Text style={[bs.footnote, { marginBottom: 14 }]}>{KIT_REVIEW_NOTICE}</Text>;
  const header = (title: string) => <><BrandHeader client={brand.org} presentation={presentation} /><Text style={[bs.eyebrow, { color: brand.accent }]}>{brand.campaign || "Campaign planning"}</Text><Text style={[bs.title, { color: brand.primary }]}>{launchMoneyText(title)}</Text><Text style={[bs.meta, { marginBottom: 8 }]}>{preparedOn()} · Draft for review</Text></>;
  const paragraph = { fontSize: 10.5, lineHeight: 1.5, marginBottom: 10, textAlign: "left" as const };
  const casePage = <Page style={bs.page} size="LETTER">{header(kit.caseDoc.title)}{notice}
    {kit.staleCase && <Text style={[bs.intro, { marginBottom: 12 }]}>Source facts have changed. The saved case text has been preserved and needs review.</Text>}
    {kit.caseDoc.sections.map((s,i) => <View key={i}>{s.heading && <Text minPresenceAhead={36} style={[bs.section, { color: brand.primary }]}>{s.heading}</Text>}{s.paras.flatMap(narrativeParagraphs).map((p,j) => <Text key={j} orphans={3} widows={3} style={paragraph}>{launchMoneyText(p)}</Text>)}</View>)}
    <BrandFooter presentation={presentation} />
  </Page>;
  const faqPage = <Page style={bs.page} size="LETTER">{header("Frequently asked questions")}{notice}
    {kit.faq.map((f,i) => <View key={i}><Text minPresenceAhead={36} style={[bs.section, { color: brand.primary }]}>{f.q}</Text>{narrativeParagraphs(f.a).map((p,j) => <Text key={j} orphans={3} widows={3} style={paragraph}>{p}</Text>)}</View>)}<BrandFooter presentation={presentation} />
  </Page>;
  const coverageHeads = ["Gift level", "Full-plan gifts", "Full-plan prospects", "Committed people", "Open prospects"];
  return pdf(<Document title={`${brand.org} - ${edition === "board" ? "Board campaign kit" : edition === "case" ? "Case summary" : "FAQs"}`} author={brand.org}>
    {edition === "board" && <Page style={bs.page} size="LETTER">{header("Board campaign kit")}{notice}
      <Text style={bs.intro}>Internal board planning copy. Coverage is shown as counts, not a prospect roster. Action owners and notes may be confidential; review before forwarding.</Text>
      <Text style={bs.section}>Campaign progress</Text>
      {[
        ["Campaign goal", launchMoney(kit.progress.goal)],
        ["Cash received", launchMoney(kit.progress.received)],
        ["Outstanding pledges", launchMoney(kit.progress.outstanding)],
        ["Total committed", launchMoney(kit.progress.committed)],
        ["Remaining to raise", launchMoney(kit.progress.remaining)],
      ].map(([label,value]) => <View key={label} wrap={false} style={bs.tr}><Text style={[bs.td, { width: "65%", fontSize: 10 }]}>{label}</Text><Text style={[bs.td, { width: "35%", textAlign: "right", fontSize: 10 }]}>{value}</Text></View>)}
      <Text style={bs.footnote}>Committed = cash received + outstanding pledge balances. Other secured funding entered in setup is separate and not added to donor commitments. Proposed asks are not money raised. Goal status: {info.setup?.values.goalStatus === "preliminary" ? "preliminary" : "approved"}.</Text>
      <Text style={bs.section}>Kit review status</Text>
      <Text style={paragraph}>{kit.latest ? `Latest recorded review: ${kit.latest.label} (${kit.latest.at}).` : "No kit review version has been recorded."}</Text>
      <Text style={paragraph}>{kit.changes.length ? `${kit.changes.length} goal or fact fields changed since that review.` : kit.latest ? "No goal or fact changes since the latest recorded review." : "Review your goal and facts before recording the first version."}</Text>
      <Text style={paragraph}>{kit.missing.length ? `Still needed: ${kit.missing.join(", ")}.` : "No essential campaign information fields are missing. This does not confirm factual or legal approval."}</Text>
      <Text style={bs.section}>In this packet</Text><Text style={paragraph}>Case summary, frequently asked questions, authoritative suggested gift chart and pyramid, coverage counts, and next actions. Saved manual narrative is retained, including any visible [ADD: ...] markers.</Text>
      <BrandFooter presentation={presentation} />
    </Page>}
    {edition !== "faq" && casePage}
    {edition !== "case" && faqPage}
    {edition === "board" && <GiftChartReportPages chart={kit.chart} org={brand.org} preparedOn={preparedOn()} brand={{ logo: brand.logo, primary: brand.primary, accent: brand.accent, campaign: brand.campaign, currency: "USD" }} />}
    {edition === "board" && <Page style={bs.page} size="LETTER">{header("Gift-level coverage")}{notice}
      <Text style={[bs.intro, { marginBottom: 12 }]}>Full campaign-plan targets from the displayed gift chart. Committed people and open proposals are counted separately at the existing allocator's assigned level. The same person may have an existing commitment and a reviewed additional ask; these are separate opportunities, not two people. Proposed asks are not commitments.</Text>
      <View style={[bs.thead, { backgroundColor: brand.primary }]}>{coverageHeads.map((h,i) => <Text key={h} style={[bs.th, { width: i === 0 ? "28%" : "18%", color: contrastInk(brand.primary) }]}>{h}</Text>)}</View>
      {kit.coverage.map((c,i) => <View key={i} style={bs.tr} wrap={false}><Text style={[bs.td,{width:"28%"}]}>{c.row.level === null ? `Under ${launchMoney(c.row.under ?? 0)}` : launchMoney(c.row.level)}</Text>{[c.row.gifts ?? "Many", c.row.prospects ?? "Not set", c.committed, c.open].map((v,j) => <Text key={j} style={[bs.td,{width:"18%"}]}>{String(v)}</Text>)}</View>)}
      <Text style={bs.footnote}>These are the authoritative full-plan targets, unchanged by campaign progress. The following page shows the distinct remaining need.</Text>
      <BrandFooter presentation={presentation} />
    </Page>}
    {edition === "board" && <Page style={bs.page} size="LETTER">{header("Remaining-slot coverage")}{notice}
      <Text style={[bs.intro,{marginBottom:12}]}>Unfilled gifts = full-plan gifts less committed people at this assigned level, clamped at zero. Remaining prospect target = unfilled gifts × this chart row's prospect-to-gift ratio, rounded up. Remaining gap subtracts each open prospect once, then clamps at zero. Additional asks remain separate from existing commitments. No capacity is treated as willingness.</Text>
      <View style={[bs.thead, { backgroundColor: brand.primary }]}>{["Gift level","Unfilled gifts","Ratio","Remaining target","Open prospects","Remaining gap"].map((h,i)=><Text key={h} style={[bs.th,{width:i===0?"28%":"14.4%",color:contrastInk(brand.primary)}]}>{h}</Text>)}</View>
      {kit.coverage.map((c,i)=><View key={i} style={bs.tr} wrap={false}>{[c.row.level===null?`Under ${launchMoney(c.row.under??0)}`:launchMoney(c.row.level),c.giftsRemaining??"Not set",c.ratio===null?"Not set":`${c.ratio}:1`,c.remainingTarget??"Not set",c.open,c.remainingGap??"Not set"].map((v,j)=><Text key={j} style={[bs.td,{width:j===0?"28%":"14.4%"}]}>{String(v)}</Text>)}</View>)}
      <Text style={bs.footnote}>Full-plan targets are unchanged. Ratios are planning assumptions, not verified willing donors. The smaller-gifts row has no fixed gift/prospect target and is not assigned a numeric deficit.</Text>
      <BrandFooter presentation={presentation} />
    </Page>}
    {edition === "board" && <Page style={bs.page} size="LETTER">{header("Next actions")}{notice}
      {!kit.actions.length && <Text style={paragraph}>No next actions have been entered. Owners are unassigned and dates are not set until your team enters them.</Text>}
      {nextActionRows(kit.actions).map((a,i) => <View key={i}><Text minPresenceAhead={40} style={bs.section}>{i + 1}. {launchMoneyText(a[0])}</Text><Text style={bs.meta}>Owner: {a[1]} · Due: {a[2]} · Status: {a[3]}</Text>{a[4] && <Text style={[paragraph,{marginTop:8}]}>{launchMoneyText(a[4])}</Text>}</View>)}
      <BrandFooter presentation={presentation} />
    </Page>}
  </Document>).toBlob();
}
