// 商品のきまり（画面設計書 SCR-07・SCR-10、CLAUDE.md 4-3 A・B）
// 商品の入力チェックは、登録画面と Excel の取り込みで同じものを使う。
import { ALLERGENS, type AllergenCode } from "@/lib/allergens";

export const PRODUCT_LIMITS = {
  nameMax: 30,
  priceMax: 99_999,
  shelfLifeMax: 365,
  allergenOtherMax: 50,
  ingredientsMax: 200,
  contentMax: 30,
  storageMax: 50,
  photoMaxBytes: 10 * 1024 * 1024,
  photoLongSide: 1200,
} as const;

export const PRODUCT_MESSAGES = {
  name: "商品名を入れてください",
  nameDup: "同じ名前の商品がもう販売中です",
  price: "価格を数字で入れてください",
  shelfLife: "賞味期限を製造日からの日数で入れてください",
  allergenOther: `${PRODUCT_LIMITS.allergenOtherMax}文字までにしてください`,
  ingredients: "原材料を入れてください",
  content: "内容量を入れてください",
  storage: "保存方法を入れてください",
  photo: "この写真は使えません（10MBまでのJPEGかPNG）",
  required: "入っていない項目があります。赤い枠のところを入れてください。",
};

export type ProductInput = {
  name: string;
  price: number;
  shelfLifeDays: number;
  allergens: AllergenCode[];
  allergenOther: string | null;
  ingredients: string;
  content: string;
  storage: string;
  onlineTarget: boolean;
};

export type ProductField = "name" | "price" | "shelfLifeDays" | "allergenOther" | "ingredients" | "content" | "storage";

export type RawProductInput = {
  name: string;
  price: string;
  shelfLifeDays: string;
  allergens: string[];
  allergenOther: string;
  ingredients: string;
  content: string;
  storage: string;
  onlineTarget: boolean;
};

/** 全角の数字やカンマ・「円」などを取り除いて、整数として読む */
export function parseInteger(value: string): number | null {
  const s = value
    .trim()
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，円日¥￥\s]/g, "");
  return /^\d+$/.test(s) ? Number(s) : null;
}

/** 商品の入力チェック。正しければ ok と値、まちがいがあれば欄ごとの文言 */
export function validateProduct(raw: RawProductInput): { ok: true; value: ProductInput } | { ok: false; errors: Partial<Record<ProductField, string>> } {
  const errors: Partial<Record<ProductField, string>> = {};
  const name = raw.name.trim();
  const ingredients = raw.ingredients.trim();
  const content = raw.content.trim();
  const storage = raw.storage.trim();
  const allergenOther = raw.allergenOther.trim();
  const price = parseInteger(raw.price);
  const shelfLifeDays = parseInteger(raw.shelfLifeDays);

  if (name.length < 1 || name.length > PRODUCT_LIMITS.nameMax) errors.name = PRODUCT_MESSAGES.name;
  if (price === null || price < 1 || price > PRODUCT_LIMITS.priceMax) errors.price = PRODUCT_MESSAGES.price;
  if (shelfLifeDays === null || shelfLifeDays < 1 || shelfLifeDays > PRODUCT_LIMITS.shelfLifeMax) errors.shelfLifeDays = PRODUCT_MESSAGES.shelfLife;
  if (allergenOther.length > PRODUCT_LIMITS.allergenOtherMax) errors.allergenOther = PRODUCT_MESSAGES.allergenOther;
  if (ingredients.length < 1 || ingredients.length > PRODUCT_LIMITS.ingredientsMax) errors.ingredients = PRODUCT_MESSAGES.ingredients;
  if (content.length < 1 || content.length > PRODUCT_LIMITS.contentMax) errors.content = PRODUCT_MESSAGES.content;
  if (storage.length < 1 || storage.length > PRODUCT_LIMITS.storageMax) errors.storage = PRODUCT_MESSAGES.storage;
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const codes = ALLERGENS.map((a) => a.code).filter((c) => raw.allergens.includes(c));
  return {
    ok: true,
    value: {
      name,
      price: price!,
      shelfLifeDays: shelfLifeDays!,
      allergens: codes,
      allergenOther: allergenOther || null,
      ingredients,
      content,
      storage,
      onlineTarget: raw.onlineTarget,
    },
  };
}

/**
 * Excel のアレルゲン欄（例：「小麦、卵、乳、アーモンド」）を読む。
 * 8品目はコードに、それ以外の言葉は「ほか」にまとめる。
 */
export function parseAllergenText(text: string): { codes: AllergenCode[]; other: string } {
  const words = text
    .split(/[、,，・\/／\s]+/)
    .map((w) => w.trim())
    .filter((w) => w !== "" && w !== "なし");
  const codes: AllergenCode[] = [];
  const other: string[] = [];
  for (const w of words) {
    const hit = ALLERGENS.find((a) => a.label === w || (a.code === "peanut" && w === "ピーナッツ") || (a.code === "shrimp" && w === "エビ") || (a.code === "crab" && w === "カニ"));
    if (hit) {
      if (!codes.includes(hit.code)) codes.push(hit.code);
    } else if (!other.includes(w)) other.push(w);
  }
  return { codes: ALLERGENS.map((a) => a.code).filter((c) => codes.includes(c)), other: other.join("、") };
}

/** 「○」「はい」「1」などを「対象にする」として読む */
export function parseYes(text: string): boolean {
  return ["○", "〇", "◯", "はい", "yes", "true", "1", "対象"].includes(text.trim().toLowerCase());
}

export type StockLot = { id: number; madeOn: string; qtyRemaining: number };

/** 在庫を1つ減らすロット：残りがある中でいちばん新しいもの（SCR-07 処理1） */
export function lotToDecrease(lots: readonly StockLot[]): StockLot | null {
  const withStock = lots.filter((l) => l.qtyRemaining > 0);
  if (withStock.length === 0) return null;
  return [...withStock].sort((a, b) => (a.madeOn === b.madeOn ? b.id - a.id : a.madeOn < b.madeOn ? 1 : -1))[0];
}
