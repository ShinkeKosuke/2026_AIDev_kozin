// 売上の集計のきまり（画面設計書 SCR-06、CLAUDE.md 4-3 D）
// 集計に使うのは、確定済みの閉店後の記録だけ。金額は記録に残した価格で計算済みのものを使う。
import { addDays, formatShortDate, previousBusinessDay, weekdayOf } from "@/lib/date";

export type Period = "day" | "week" | "month";
export const PERIODS: { key: Period; label: string }[] = [
  { key: "day", label: "日" },
  { key: "week", label: "週" },
  { key: "month", label: "月" },
];

export function parsePeriod(value: string | undefined): Period {
  return value === "day" || value === "month" ? value : "week";
}

export type ClosingRecord = {
  date: string;
  productId: number;
  sold: number;
  salesAmount: number;
  wasteExpired: number;
  wasteOther: number;
};

export type Range = { from: string; to: string; label: string };

/**
 * 集計する期間
 * ・日：今日（今日の記録が未確定なら前の営業日）
 * ・週：直近7日間（今日を含む）
 * ・月：今月1日〜今日
 */
export function periodRange(period: Period, today: string, todayConfirmed: boolean, closedWeekdays: readonly number[]): Range {
  if (period === "day") {
    const d = todayConfirmed ? today : previousBusinessDay(today, closedWeekdays);
    return { from: d, to: d, label: `${formatShortDate(d)}${d === today ? "（今日）" : ""}` };
  }
  if (period === "week") {
    const from = addDays(today, -6);
    return { from, to: today, label: `直近7日間（${formatShortDate(from)}〜${formatShortDate(today)}）` };
  }
  const from = `${today.slice(0, 7)}-01`;
  return { from, to: today, label: `今月（${formatShortDate(from)}〜${formatShortDate(today)}）` };
}

export type DayPoint = { date: string; amount: number; closed: boolean; hasRecord: boolean };

/** 期間内の日ごとの売上（記録のない日は 0、定休日は closed） */
export function dailySeries(records: readonly ClosingRecord[], range: Range, closedWeekdays: readonly number[]): DayPoint[] {
  const byDate = new Map<string, number>();
  for (const r of records) byDate.set(r.date, (byDate.get(r.date) ?? 0) + r.salesAmount);
  const points: DayPoint[] = [];
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) {
    points.push({ date: d, amount: byDate.get(d) ?? 0, closed: closedWeekdays.includes(weekdayOf(d)), hasRecord: byDate.has(d) });
  }
  return points;
}

export type ProductSummary = {
  productId: number;
  name: string;
  sold: number;
  amount: number;
  wasteExpired: number;
  wasteOther: number;
};

/** 商品ごとの売れた数・金額・廃棄数（売れた数の多い順。同じなら金額の多い順） */
export function productSummary(records: readonly ClosingRecord[], products: readonly { id: number; name: string }[]): ProductSummary[] {
  const map = new Map<number, ProductSummary>(
    products.map((p) => [p.id, { productId: p.id, name: p.name, sold: 0, amount: 0, wasteExpired: 0, wasteOther: 0 }]),
  );
  for (const r of records) {
    const s = map.get(r.productId);
    if (!s) continue;
    s.sold += r.sold;
    s.amount += r.salesAmount;
    s.wasteExpired += r.wasteExpired;
    s.wasteOther += r.wasteOther;
  }
  return [...map.values()].sort((a, b) => b.sold - a.sold || b.amount - a.amount || a.productId - b.productId);
}

export function totalAmount(records: readonly ClosingRecord[]): number {
  return records.reduce((s, r) => s + r.salesAmount, 0);
}
