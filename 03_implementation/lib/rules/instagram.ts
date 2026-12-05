// Instagram 投稿文の組み立て（画面設計書 SCR-08、CLAUDE.md 4-3 E・6章「AIの扱い」）
// AI に作らせるのは紹介文とハッシュタグだけ。原材料・アレルゲン・賞味期限・保存方法は、登録データをそのまま決まった位置に差し込む。
import { allergenLabels } from "@/lib/allergens";

export const POST_MAX = 2200; // Instagram の上限
export const MEMO_MAX = 100;
export const HASHTAG_MAX = 10;

export type ProductFacts = {
  name: string;
  price: number;
  content: string;
  storage: string;
  ingredients: string;
  allergens: string[];
  allergenOther: string | null;
  shelfLifeDays: number;
};

/** ハッシュタグをそろえる：先頭に #、空白をとる、同じものは1つ、最大10個 */
export function normalizeHashtags(tags: readonly string[]): string[] {
  const out: string[] = [];
  for (const t of tags) {
    const body = t.replace(/^[#＃]+/, "").replace(/[\s#＃]/g, "");
    if (body === "") continue;
    const tag = `#${body}`;
    if (!out.includes(tag)) out.push(tag);
    if (out.length >= HASHTAG_MAX) break;
  }
  return out;
}

/** 登録データから作る、決まった形の商品情報（AI は作らない） */
export function factsBlock(p: ProductFacts): string {
  const allergens = [...allergenLabels(p.allergens), ...(p.allergenOther ? [p.allergenOther] : [])];
  return [
    `🍪 ${p.name}（${p.content}）¥${p.price.toLocaleString("ja-JP")}（税込）`,
    `原材料：${p.ingredients}`,
    `アレルゲン：${allergens.length > 0 ? allergens.join("・") : "特定原材料8品目は使っていません"}`,
    `賞味期限：製造日から${p.shelfLifeDays}日`,
    `保存方法：${p.storage}`,
  ].join("\n");
}

/** 紹介文 ＋ 商品情報 ＋ ハッシュタグ。2,200文字をこえるときは紹介文を短くする */
export function composePost(draft: { caption: string; hashtags: readonly string[] }, p: ProductFacts): string {
  const facts = factsBlock(p);
  const tags = normalizeHashtags(draft.hashtags).join(" ");
  const tail = `\n\n${facts}${tags ? `\n\n${tags}` : ""}`;
  let caption = draft.caption.trim();
  const room = POST_MAX - tail.length;
  if (caption.length > room) caption = `${caption.slice(0, Math.max(0, room - 1))}…`;
  return caption + tail;
}
