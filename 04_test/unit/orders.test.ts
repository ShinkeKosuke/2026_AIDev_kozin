// 注文のきまりのテスト（画面設計書 SCR-03・SCR-04）
import { describe, expect, it } from "vitest";
import { nextBusinessDay } from "@/lib/date";
import {
  checkPickupDate,
  defaultPickupDate,
  isAllowedStatusChange,
  isEditable,
  isValidPhone,
  mergeItems,
  nextStatus,
  orderTotal,
  pickupTimeSlots,
} from "@/lib/rules/orders";

const WED = [3];

describe("電話番号", () => {
  it("数字とハイフンで、数字が10〜11けたなら正しい", () => {
    expect(isValidPhone("090-1234-5678")).toBe(true);
    expect(isValidPhone("0312345678")).toBe(true);
    expect(isValidPhone(" 03-1234-5678 ")).toBe(true);
  });
  it("けたが足りない・多い、ほかの文字があるとまちがい", () => {
    expect(isValidPhone("090-123-456")).toBe(false); // 9けた
    expect(isValidPhone("090-1234-56789")).toBe(false);
    expect(isValidPhone("090(1234)5678")).toBe(false);
    expect(isValidPhone("")).toBe(false);
  });
});

describe("受け取り日", () => {
  const today = "2026-12-05"; // 土曜
  it("今日〜30日後の営業日なら選べる", () => {
    expect(checkPickupDate("2026-12-05", today, WED)).toBeNull();
    expect(checkPickupDate("2027-01-04", today, WED)).toBeNull(); // 30日後（月曜）
  });
  it("過去・31日後・定休日・形のちがう日は選べない", () => {
    expect(checkPickupDate("2026-12-04", today, WED)).toBe("past");
    expect(checkPickupDate("2027-01-05", today, WED)).toBe("tooFar");
    expect(checkPickupDate("2026-12-09", today, WED)).toBe("closed"); // 水曜
    expect(checkPickupDate("2026/12/06", today, WED)).toBe("format");
  });
  it("初期値は明日。明日が定休日なら次の営業日", () => {
    expect(defaultPickupDate("2026-12-05", WED)).toBe("2026-12-06");
    expect(defaultPickupDate("2026-12-08", WED)).toBe("2026-12-10"); // 火曜 → 水曜をとばして木曜
    expect(nextBusinessDay("2026-12-08", WED)).toBe("2026-12-10");
  });
});

describe("受け取り時間", () => {
  it("営業時間内の30分きざみ", () => {
    const slots = pickupTimeSlots("10:00", "18:00");
    expect(slots[0]).toBe("10:00");
    expect(slots[1]).toBe("10:30");
    expect(slots.at(-1)).toBe("18:00");
    expect(slots).toHaveLength(17);
  });
});

describe("商品と数", () => {
  it("同じ商品は1行にまとめ、0 の行は消す", () => {
    expect(
      mergeItems([
        { productId: 1, qty: 2 },
        { productId: 2, qty: 0 },
        { productId: 1, qty: 3 },
      ]),
    ).toEqual([{ productId: 1, qty: 5 }]);
  });
  it("合計点数と合計金額（紙芝居の例：マドレーヌ 6・ココアクッキー 3 → ¥1,740）", () => {
    expect(
      orderTotal([
        { qty: 6, price: 200 },
        { qty: 3, price: 180 },
      ]),
    ).toEqual({ count: 9, amount: 1740 });
  });
});

describe("注文の状態", () => {
  it("受付 → 準備完了 → 受け渡し済み の順に進む", () => {
    expect(nextStatus("RECEIVED")).toBe("READY");
    expect(nextStatus("READY")).toBe("HANDED_OVER");
    expect(nextStatus("HANDED_OVER")).toBeNull();
    expect(nextStatus("CANCELLED")).toBeNull();
  });
  it("進める変更と、1つ戻す変更（元にもどす）だけを認める", () => {
    expect(isAllowedStatusChange("RECEIVED", "READY")).toBe(true);
    expect(isAllowedStatusChange("HANDED_OVER", "READY")).toBe(true);
    expect(isAllowedStatusChange("RECEIVED", "HANDED_OVER")).toBe(false);
    expect(isAllowedStatusChange("CANCELLED", "RECEIVED")).toBe(false);
  });
  it("変更・取り消しができるのは受付と準備完了だけ", () => {
    expect(isEditable("RECEIVED")).toBe(true);
    expect(isEditable("READY")).toBe(true);
    expect(isEditable("HANDED_OVER")).toBe(false);
    expect(isEditable("CANCELLED")).toBe(false);
  });
});
