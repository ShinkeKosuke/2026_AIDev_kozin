// 売上の集計のテスト（画面設計書 SCR-06）
import { describe, expect, it } from "vitest";
import { dailySeries, parsePeriod, periodRange, productSummary, totalAmount, type ClosingRecord } from "@/lib/rules/sales";

const WED = [3];
const today = "2026-12-05"; // 土曜

describe("期間", () => {
  it("初期値は週", () => {
    expect(parsePeriod(undefined)).toBe("week");
    expect(parsePeriod("xxx")).toBe("week");
    expect(parsePeriod("month")).toBe("month");
  });
  it("日：今日が確定済みなら今日、未確定なら前の営業日", () => {
    expect(periodRange("day", today, true, WED)).toMatchObject({ from: today, to: today, label: "12/5（今日）" });
    expect(periodRange("day", "2026-12-10", false, WED)).toMatchObject({ from: "2026-12-08" }); // 木 → 水をとばして火
  });
  it("週：直近7日間（紙芝居の例 11/29〜12/5）", () => {
    expect(periodRange("week", today, false, WED)).toEqual({ from: "2026-11-29", to: today, label: "直近7日間（11/29〜12/5）" });
  });
  it("月：今月1日〜今日", () => {
    expect(periodRange("month", today, false, WED)).toMatchObject({ from: "2026-12-01", to: today });
  });
});

const records: ClosingRecord[] = [
  { date: "2026-12-04", productId: 1, sold: 10, salesAmount: 1800, wasteExpired: 0, wasteOther: 1 },
  { date: "2026-12-04", productId: 2, sold: 12, salesAmount: 2400, wasteExpired: 2, wasteOther: 0 },
  { date: "2026-12-05", productId: 1, sold: 5, salesAmount: 900, wasteExpired: 1, wasteOther: 0 },
  { date: "2026-12-05", productId: 3, sold: 15, salesAmount: 3300, wasteExpired: 0, wasteOther: 0 },
];

describe("日ごとの売上", () => {
  it("記録のない日は 0、定休日（水曜）は印を付ける", () => {
    const s = dailySeries(records, periodRange("week", today, true, WED), WED);
    expect(s).toHaveLength(7);
    expect(s.find((d) => d.date === "2026-12-02")).toMatchObject({ closed: true, amount: 0, hasRecord: false });
    expect(s.find((d) => d.date === "2026-12-04")).toMatchObject({ amount: 4200, hasRecord: true });
    expect(s.at(-1)).toMatchObject({ date: today, amount: 4200 });
  });
});

describe("商品ごとの集計", () => {
  const products = [
    { id: 1, name: "プレーンクッキー" },
    { id: 2, name: "マドレーヌ" },
    { id: 3, name: "フィナンシェ" },
    { id: 4, name: "レモンケーキ" },
  ];
  it("売れた数の多い順。記録のない商品も 0 で出す", () => {
    const s = productSummary(records, products);
    expect(s.map((p) => [p.name, p.sold])).toEqual([
      ["フィナンシェ", 15],
      ["プレーンクッキー", 15],
      ["マドレーヌ", 12],
      ["レモンケーキ", 0],
    ]);
  });
  it("同じ数なら金額の多い順", () => {
    const s = productSummary(records, products);
    // プレーンクッキー 15個 2,700円 と フィナンシェ 15個 3,300円 → 金額の多いフィナンシェが先
    expect(s[0].name).toBe("フィナンシェ");
  });
  it("廃棄数（期限切れ・試食や割れ）と合計金額", () => {
    const s = productSummary(records, products);
    expect(s.find((p) => p.productId === 1)).toMatchObject({ wasteExpired: 1, wasteOther: 1, amount: 2700 });
    expect(totalAmount(records)).toBe(8400);
  });
});
