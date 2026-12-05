// Instagram 投稿文の組み立てのテスト（画面設計書 SCR-08）
import { describe, expect, it } from "vitest";
import { POST_MAX, composePost, factsBlock, normalizeHashtags, type ProductFacts } from "@/lib/rules/instagram";

const madeleine: ProductFacts = {
  name: "マドレーヌ",
  price: 200,
  content: "1個",
  storage: "常温・直射日光と高温多湿を避ける",
  ingredients: "小麦粉、バター、砂糖、卵、はちみつ",
  allergens: ["milk", "wheat", "egg"],
  allergenOther: null,
  shelfLifeDays: 3,
};

describe("ハッシュタグ", () => {
  it("先頭に # を付け、空白をとり、同じものは1つにする", () => {
    expect(normalizeHashtags(["焼き菓子", "#マドレーヌ", "＃おやつ 時間", "焼き菓子", " "])).toEqual(["#焼き菓子", "#マドレーヌ", "#おやつ時間"]);
  });
  it("最大10個", () => {
    expect(normalizeHashtags(Array.from({ length: 15 }, (_, i) => `tag${i}`))).toHaveLength(10);
  });
});

describe("商品情報（登録データをそのまま使う）", () => {
  it("原材料・アレルゲン（8品目の並び順）・賞味期限・保存方法を入れる", () => {
    const f = factsBlock(madeleine);
    expect(f).toContain("原材料：小麦粉、バター、砂糖、卵、はちみつ");
    expect(f).toContain("アレルゲン：小麦・卵・乳");
    expect(f).toContain("賞味期限：製造日から3日");
    expect(f).toContain("保存方法：常温・直射日光と高温多湿を避ける");
    expect(f).toContain("¥200（税込）");
  });
  it("8品目以外のアレルゲンも出す。何もないときはそう書く", () => {
    expect(factsBlock({ ...madeleine, allergenOther: "アーモンド" })).toContain("アレルゲン：小麦・卵・乳・アーモンド");
    expect(factsBlock({ ...madeleine, allergens: [] })).toContain("特定原材料8品目は使っていません");
  });
});

describe("投稿文", () => {
  it("紹介文 → 商品情報 → ハッシュタグ の順", () => {
    const post = composePost({ caption: "しっとり焼き上げました。", hashtags: ["焼き菓子", "マドレーヌ"] }, madeleine);
    expect(post.indexOf("しっとり")).toBe(0);
    expect(post.indexOf("原材料")).toBeGreaterThan(post.indexOf("しっとり"));
    expect(post.trimEnd().endsWith("#焼き菓子 #マドレーヌ")).toBe(true);
  });
  it("AI の紹介文が長すぎても 2,200文字に収め、商品情報は削らない", () => {
    const post = composePost({ caption: "あ".repeat(5000), hashtags: ["焼き菓子"] }, madeleine);
    expect(post.length).toBeLessThanOrEqual(POST_MAX);
    expect(post).toContain("原材料：小麦粉、バター、砂糖、卵、はちみつ");
    expect(post).toContain("#焼き菓子");
  });
});
