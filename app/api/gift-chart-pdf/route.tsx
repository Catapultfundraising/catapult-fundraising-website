import { NextResponse } from "next/server";
import { buildGiftChart, formatCompactDollars, formatDollars, MAX_GOAL, MIN_GOAL } from "@/lib/gift-chart";
import { GiftChartReport, registerGiftChartReportFonts } from "@/lib/gift-chart-report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { renderToBuffer, Font } = await import("@react-pdf/renderer");
  registerGiftChartReportFonts(Font);
  const url = new URL(request.url);
  const raw = Number(url.searchParams.get("goal"));
  if (!Number.isFinite(raw) || raw < MIN_GOAL || raw > MAX_GOAL) {
    return NextResponse.json(
      { error: `Provide a goal between ${formatDollars(MIN_GOAL)} and ${formatDollars(MAX_GOAL)}.` },
      { status: 400 },
    );
  }
  const org = (url.searchParams.get("org") || "").trim().slice(0, 80);
  const chart = buildGiftChart(raw);
  const preparedOn = new Date().toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const doc = <GiftChartReport chart={chart} org={org} preparedOn={preparedOn} />;

  const buffer = await renderToBuffer(doc);
  const slug = formatCompactDollars(chart.goal).replace(/[^0-9A-Za-z]/g, "");
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Catapult_Gift_Chart_${slug}.pdf"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
