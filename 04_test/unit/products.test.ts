// 商品のきまりのテスト（画面設計書 SCR-07・SCR-10）
import { describe, expect, it } from "vitest";
import { lotToDecrease, parseAllergenText, parseInteger, parseYes, validateProduct, type RawProductInput } from "@/lib/rules/products";

const base: RawProductInput = {
  name: "マドレーヌ",
  price: "200",
  shelfLifeDays: "3",
  allergens: ["milk", "wheat", "egg"],
  allergenOther: "",
  ingredients: "小麦粉、バター、砂糖、卵、はちみつ",
  content: "1個",
  storage: "常温",
  onlineTarget: false,
};

describe("商品の入力チェック", () => {
  it("正しい入力。アレルゲンは8品目の並び順にそろえる", () => {
    const r = validateProduct(base);
    expect(r.ok && r.value).toMatchObject({ name: "マドレーヌ", price: 200, shelfLifeDays: 3, allergens: ["wheat", "egg", "milk"], allergenOther: null });
  });
  it("8品目以外のコードは捨てる", () => {
    const r = validateProduct({ ...base, allergens: ["wheat", "almond"] });
    expect(r.ok && r.value.allergens).toEqual(["wheat"]);
  });
  it("必須が空・範囲外ならその欄にエラー", () => {
    const r = validateProduct({ ...base, name: " ", price: "0", shelfLifeDays: "366", ingredients: "", content: "", storage: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["content", "ingredients", "name", "price", "shelfLifeDays", "storage"]);
  });
  it("価格は 1〜99,999、賞味期限は 1〜365", () => {
    expect(validateProduct({ ...base, price: "99999", shelfLifeDays: "365" }).ok).toBe(true);
    expect(validateProduct({ ...base, price: "100000" }).ok).toBe(false);
    expect(validateProduct({ ...base, shelfLifeDays: "0" }).ok).toBe(false);
  });
  it("全角数字・カンマ・「円」「日」も数字として読む", () => {
    expect(parseInteger("１，２００円")).toBe(1200);
    expect(parseInteger("30日")).toBe(30);
    expect(parseInteger("たくさん")).toBeNull();
    expect(parseInteger("1.5")).toBeNull();
  });
});

describe("Excel のアレルゲン欄", () => {
  it("8品目はコードに、それ以外は「ほか」にまとめる", () => {
    expect(parseAllergenText("小麦、卵、乳、アーモンド")).toEqual({ codes: ["wheat", "egg", "milk"], other: "アーモンド" });
    expect(parseAllergenText("ピーナッツ・くるみ")).toEqual({ codes: ["walnut", "peanut"], other: "" });
    expect(parseAllergenText("なし")).toEqual({ codes: [], other: "" });
    expect(parseAllergenText("")).toEqual({ codes: [], other: "" });
  });
  it("ネット出品の欄は ○・はい・1 を「対象」と読む", () => {
    expect(parseYes("○")).toBe(true);
    expect(parseYes("はい")).toBe(true);
    expect(parseYes("")).toBe(false);
    expect(parseYes("×")).toBe(false);
  });
});

describe("在庫の修正", () => {
  it("− はいちばん新しいロット（残りがあるもの）から減らす", () => {
    const lots = [
      { id: 1, madeOn: "2026-12-03", qtyRemaining: 2 },
      { id: 2, madeOn: "2026-12-05", qtyRemaining: 0 },
      { id: 3, madeOn: "2026-12-04", qtyRemaining: 5 },
    ];
    expect(lotToDecrease(lots)?.id).toBe(3);
    expect(lotToDecrease([{ id: 1, madeOn: "2026-12-05", qtyRemaining: 0 }])).toBeNull();
  });
});
