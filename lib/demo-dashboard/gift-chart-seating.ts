import { buildGiftChart } from "@/lib/gift-chart";
import { DEMO_DONORS, type Donor } from "./data";

export function seatGiftChart(goal: number, donors: Donor[] = DEMO_DONORS) {
  const chart = buildGiftChart(goal);
  const levels = chart.rows.filter((r) => r.level !== null);
  const seat = (amt: number) => levels.findIndex((r) => amt >= r.level!);
  return chart.rows.map((row, i) => {
    const isMany = row.level === null;
    const inRow = (amt: number) => (isMany ? seat(amt) === -1 : seat(amt) === i);
    return {
      row,
      committed: donors.filter((d) => d.pledge && inRow(d.pledge.amount)),
      prospects: donors.filter((d) => !d.pledge && d.ask && d.stage !== "Declined" && inRow(d.ask)),
    };
  });
}

