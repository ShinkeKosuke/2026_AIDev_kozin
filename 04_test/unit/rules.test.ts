// 業務ルールのテスト（画面設計書 SCR-02・SCR-05、CLAUDE.md 4-3・4-4）
import { describe, expect, it } from "vitest";
import { addDays, previousBusinessDay, weekdayOf } from "@/lib/date";
import { defaultProductionQty, expiryDate, isValidProductionQty } from "@/lib/rules/production";
import { canCarryOver, computeClosing, groupByExpiry, type LotOnHand } from "@/lib/rules/closing";

describe("日付", () => {
  it("日数を足す（月・年をまたぐ）", () => {
    expect(addDays("2026-12-05", 30)).toBe("2027-01-04");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("前の営業日は定休日（水曜）をとばす", () => {
    expect(weekdayOf("2026-12-03")).toBe(4); // 木曜
    expect(previousBusinessDay("2026-12-03", [3])).toBe("2026-12-01"); // 木 → 水をとばして火
    expect(previousBusinessDay("2026-12-05", [3])).toBe("2026-12-04"); // 土 → 金
  });
});

describe("朝の製造数", () => {
  it("初期値 ＝ 前の営業日の売れた数 ＋ 今日お渡しの取り置き数", () => {
    expect(defaultProductionQty(18, 6)).toBe(24);
    expect(defaultProductionQty(0, 0)).toBe(0);
  });
  it("期限日 ＝ 製造日 ＋ 賞味期限の日数（紙芝居の例と同じ）", () => {
    expect(expiryDate("2026-12-05", 3)).toBe("2026-12-08"); // マドレーヌ
    expect(expiryDate("2026-12-05", 7)).toBe("2026-12-12"); // フィナンシェ
    expect(expiryDate("2026-12-05", 30)).toBe("2027-01-04"); // プレーンクッキー
  });
  it("製造数は 0〜999 の整数", () => {
    expect(isValidProductionQty(0)).toBe(true);
    expect(isValidProductionQty(999)).toBe(true);
    expect(isValidProductionQty(1000)).toBe(false);
    expect(isValidProductionQty(-1)).toBe(false);
    expect(isValidProductionQty(1.5)).toBe(false);
  });
});

describe("賞味期限の判定", () => {
  it("入力日が期限日より前・当日なら明日も販売、過ぎていれば廃棄", () => {
    expect(canCarryOver("2026-12-05", "2026-12-08")).toBe(true);
    expect(canCarryOver("2026-12-05", "2026-12-05")).toBe(true); // 期限の当日は明日も販売（確認済みのルール）
    expect(canCarryOver("2026-12-05", "2026-12-04")).toBe(false);
  });
});

describe("閉店後の計算", () => {
  const today = "2026-12-05";

  it("売れた数と売上金額（ロット1つ）", () => {
    const lots: LotOnHand[] = [{ id: 1, madeOn: today, expiresOn: "2027-01-04", qty: 24 }];
    const r = computeClosing({ date: today, lots, leftover: 3, wasteOther: 0, price: 180 });
    expect(r.ok && r.result).toMatchObject({ displayed: 24, sold: 21, carryNext: 3, wasteExpired: 0, salesAmount: 3780 });
  });

  it("紙芝居のマドレーヌ：古い分（期限切れ）から売れたとみなし、残りは新しい分から割り当てる", () => {
    const lots: LotOnHand[] = [
      { id: 1, madeOn: "2026-12-01", expiresOn: "2026-12-04", qty: 2 }, // 期限切れのロット
      { id: 2, madeOn: today, expiresOn: "2026-12-08", qty: 13 },
    ];
    // 残り 4 → 新しいロットから 4 個 → すべて明日も販売
    const a = computeClosing({ date: today, lots, leftover: 4, wasteOther: 0, price: 200 });
    expect(a.ok && a.result).toMatchObject({ displayed: 15, sold: 11, carryNext: 4, wasteExpired: 0 });
    // 残り 15（まったく売れなかった）→ 新しいロット 13 個は明日も販売、古いロット 2 個は廃棄
    const b = computeClosing({ date: today, lots, leftover: 15, wasteOther: 0, price: 200 });
    expect(b.ok && b.result).toMatchObject({ sold: 0, carryNext: 13, wasteExpired: 2, salesAmount: 0 });
    if (b.ok) {
      expect(groupByExpiry(b.result.lots, true)).toEqual([{ expiresOn: "2026-12-08", qty: 13 }]);
      expect(groupByExpiry(b.result.lots, false)).toEqual([{ expiresOn: "2026-12-04", qty: 2 }]);
    }
  });

  it("試食・割れなどは売れた数から除く", () => {
    const lots: LotOnHand[] = [{ id: 1, madeOn: today, expiresOn: "2026-12-12", qty: 24 }];
    const r = computeClosing({ date: today, lots, leftover: 1, wasteOther: 2, price: 220 });
    expect(r.ok && r.result).toMatchObject({ sold: 21, salesAmount: 4620 });
  });

  it("同じ製造日のロットが2つあれば、あとで作った方（id が大きい方）から残りを割り当てる", () => {
    const lots: LotOnHand[] = [
      { id: 5, madeOn: today, expiresOn: "2026-12-06", qty: 3 },
      { id: 9, madeOn: today, expiresOn: "2026-12-06", qty: 3 },
    ];
    const r = computeClosing({ date: today, lots, leftover: 4, wasteOther: 0, price: 100 });
    expect(r.ok && r.result.lots.map((l) => [l.id, l.remaining])).toEqual([
      [9, 3],
      [5, 1],
    ]);
  });

  it("並べた数より多い残りや、合計が並べた数をこえる試食・割れはエラー", () => {
    const lots: LotOnHand[] = [{ id: 1, madeOn: today, expiresOn: "2026-12-12", qty: 10 }];
    expect(computeClosing({ date: today, lots, leftover: 11, wasteOther: 0, price: 1 })).toEqual({ ok: false, error: "leftoverRange" });
    expect(computeClosing({ date: today, lots, leftover: 8, wasteOther: 3, price: 1 })).toEqual({ ok: false, error: "wasteOtherRange" });
    expect(computeClosing({ date: today, lots, leftover: -1, wasteOther: 0, price: 1 })).toEqual({ ok: false, error: "leftoverRange" });
  });

  it("ロットがない商品は、並べた数 0・残り 0 だけを受け付ける", () => {
    const r = computeClosing({ date: today, lots: [], leftover: 0, wasteOther: 0, price: 200 });
    expect(r.ok && r.result).toMatchObject({ displayed: 0, sold: 0, salesAmount: 0 });
  });
});
