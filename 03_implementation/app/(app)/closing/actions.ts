"use server";
// SCR-05 閉店後の残数入力：確定と、店長による確定のやり直し
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireManager, requireUser } from "@/lib/auth/session";
import { todayInTokyo } from "@/lib/date";
import { computeClosing } from "@/lib/rules/closing";

export type ClosingState = {
  error?: string;
  /** 商品ID → エラーの文言 */
  fieldErrors?: Record<number, string>;
};

type LotSnapshot = { id: number; qtyRemaining: number };

function parseCount(raw: FormDataEntryValue | null): number | null {
  const s = String(raw ?? "").trim();
  if (s === "") return null;
  return /^\d{1,4}$/.test(s) ? Number(s) : NaN;
}

export async function confirmClosing(_prev: ClosingState, formData: FormData): Promise<ClosingState> {
  const user = await requireUser();
  const today = todayInTokyo();

  const outcome = await prisma.$transaction(async (tx): Promise<ClosingState | "ok"> => {
    if ((await tx.dailyClosing.count({ where: { date: today } })) > 0) {
      return { error: "今日の記録はもう確定しています。" };
    }
    const products = await tx.product.findMany({
      where: { onSale: true },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      select: { id: true, name: true, price: true },
    });
    const lots = await tx.lot.findMany({
      where: { productId: { in: products.map((p) => p.id) }, qtyRemaining: { gt: 0 } },
      orderBy: [{ madeOn: "asc" }, { id: "asc" }],
    });

    const fieldErrors: Record<number, string> = {};
    let missing = 0;
    const plans: { product: (typeof products)[number]; productLots: typeof lots; result: Extract<ReturnType<typeof computeClosing>, { ok: true }>["result"] }[] = [];

    for (const product of products) {
      const productLots = lots.filter((l) => l.productId === product.id);
      const displayed = productLots.reduce((s, l) => s + l.qtyRemaining, 0);
      const leftoverRaw = parseCount(formData.get(`leftover_${product.id}`));
      // 並べた数が 0 の商品は、残りも 0 として扱う（入力しなくてよい）
      const leftover = leftoverRaw === null ? (displayed === 0 ? 0 : null) : leftoverRaw;
      if (leftover === null) {
        missing++;
        fieldErrors[product.id] = "残った数を入れてください";
        continue;
      }
      const wasteOther = parseCount(formData.get(`waste_${product.id}`)) ?? 0;
      const r = computeClosing({
        date: today,
        lots: productLots.map((l) => ({ id: l.id, madeOn: l.madeOn, expiresOn: l.expiresOn, qty: l.qtyRemaining })),
        leftover,
        wasteOther,
        price: product.price,
      });
      if (!r.ok) {
        fieldErrors[product.id] =
          r.error === "leftoverRange" ? `並べた数（${displayed}個）より多くは入れられません。` : "試食・割れなどが、残りと合わせて並べた数をこえています。";
        continue;
      }
      plans.push({ product, productLots, result: r.result });
    }

    if (Object.keys(fieldErrors).length > 0) {
      return {
        error: missing > 0 ? `残りが入っていない商品があります（${missing}件）。0のときは0を入れてください。` : "入れた数を確かめてください。",
        fieldErrors,
      };
    }

    for (const { product, productLots, result } of plans) {
      // ロットの残りを更新：明日も販売にした分だけ残し、ほか（売れた・廃棄）は 0 にする
      const keep = new Map(result.lots.filter((l) => l.carry).map((l) => [l.id, l.remaining]));
      for (const lot of productLots) {
        const next = keep.get(lot.id) ?? 0;
        if (next !== lot.qtyRemaining) await tx.lot.update({ where: { id: lot.id }, data: { qtyRemaining: next } });
      }
      const lotsBefore: LotSnapshot[] = productLots.map((l) => ({ id: l.id, qtyRemaining: l.qtyRemaining }));
      const carriedOver = productLots.filter((l) => l.madeOn < today).reduce((s, l) => s + l.qtyRemaining, 0);
      await tx.dailyClosing.create({
        data: {
          date: today,
          productId: product.id,
          carriedOver,
          produced: result.displayed - carriedOver,
          displayed: result.displayed,
          leftover: result.leftover,
          carryNext: result.carryNext,
          wasteExpired: result.wasteExpired,
          wasteOther: result.wasteOther,
          sold: result.sold,
          price: product.price,
          salesAmount: result.salesAmount,
          lotsBefore,
          confirmedById: user.id,
        },
      });
    }
    return "ok";
  });

  if (outcome !== "ok") return outcome;
  redirect(user.role === "MANAGER" ? "/sales?done=closing" : "/?done=closing");
}

/** 店長だけ：今日の確定を取り消して、入力し直せるようにする */
export async function undoClosing(): Promise<void> {
  await requireManager();
  const today = todayInTokyo();
  await prisma.$transaction(async (tx) => {
    const rows = await tx.dailyClosing.findMany({ where: { date: today } });
    for (const row of rows) {
      for (const snap of row.lotsBefore as LotSnapshot[]) {
        await tx.lot.update({ where: { id: snap.id }, data: { qtyRemaining: snap.qtyRemaining } });
      }
    }
    await tx.dailyClosing.deleteMany({ where: { date: today } });
  });
  redirect("/closing?undone=1");
}
