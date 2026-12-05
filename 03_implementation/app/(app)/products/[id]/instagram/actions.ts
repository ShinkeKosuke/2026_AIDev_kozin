"use server";
// SCR-08 Instagram 投稿文の下書きを作る（店長だけ）。下書きは保存しない
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth/session";
import { createInstagramDraft } from "@/lib/ai/instagram";
import { MEMO_MAX, composePost } from "@/lib/rules/instagram";

export type DraftResponse = { ok: true; text: string } | { ok: false; message: string };

const MESSAGES = {
  no_key: "AI の設定（API キー）がまだです。.env の ANTHROPIC_API_KEY を入れてから、アプリを起動し直してください。",
  auth: "AI の API キーが正しくないようです。.env の ANTHROPIC_API_KEY を確かめてください。",
  busy: "下書きを作れませんでした。少し時間をおいて、もう一度お試しください。",
  refused: "この内容では下書きを作れませんでした。ひとことメモを変えて、もう一度お試しください。",
  failed: "下書きを作れませんでした。少し時間をおいて、もう一度お試しください。",
} as const;

export async function generateDraft(productId: number, memo: string): Promise<DraftResponse> {
  await requireManager();
  const m = String(memo ?? "").trim();
  if (m.length > MEMO_MAX) return { ok: false, message: `メモは${MEMO_MAX}文字までにしてください` };
  const p = Number.isInteger(productId) ? await prisma.product.findUnique({ where: { id: productId } }) : null;
  if (!p) return { ok: false, message: "商品が見つかりませんでした。" };

  const r = await createInstagramDraft({ name: p.name, content: p.content, storage: p.storage, memo: m });
  if (!r.ok) return { ok: false, message: MESSAGES[r.reason] };
  // 原材料・アレルゲン・賞味期限は AI の文ではなく、登録データを差し込む
  const text = composePost(r.draft, {
    name: p.name,
    price: p.price,
    content: p.content,
    storage: p.storage,
    ingredients: p.ingredients,
    allergens: (p.allergens as string[]) ?? [],
    allergenOther: p.allergenOther,
    shelfLifeDays: p.shelfLifeDays,
  });
  return { ok: true, text };
}
