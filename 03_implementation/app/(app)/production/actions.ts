"use server";
// SCR-02 今日の製造数の確定
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { todayInTokyo } from "@/lib/date";
import { expiryDate, isValidProductionQty } from "@/lib/rules/production";

export type ProductionState = {
  error?: string;
  /** 商品ID → エラーの文言 */
  fieldErrors?: Record<number, string>;
};

const CLOSED_MESSAGE = "今日の記録は確定済みのため、直せません。";
const RANGE_MESSAGE = "0から999までの数を入れてください";

export async function confirmProduction(_prev: ProductionState, formData: FormData): Promise<ProductionState> {
  const user = await requireUser();
  const today = todayInTokyo();

  const products = await prisma.product.findMany({ where: { onSale: true }, select: { id: true, shelfLifeDays: true } });
  const fieldErrors: Record<number, string> = {};
  const entries: { productId: number; shelfLifeDays: number; qty: number }[] = [];
  for (const p of products) {
    const raw = String(formData.get(`qty_${p.id}`) ?? "").trim();
    const qty = /^\d{1,3}$/.test(raw) ? Number(raw) : NaN;
    if (!isValidProductionQty(qty)) fieldErrors[p.id] = RANGE_MESSAGE;
    else entries.push({ productId: p.id, shelfLifeDays: p.shelfLifeDays, qty });
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { error: "入れた数を確かめてください。", fieldErrors };
  }

  const result = await prisma.$transaction(async (tx) => {
    if ((await tx.dailyClosing.count({ where: { date: today } })) > 0) return "closed" as const;
    for (const e of entries) {
      await tx.dailyProduction.upsert({
        where: { date_productId: { date: today, productId: e.productId } },
        update: { qty: e.qty, confirmedById: user.id, confirmedAt: new Date() },
        create: { date: today, productId: e.productId, qty: e.qty, confirmedById: user.id },
      });
      // 今日の製造ロット。直したときは数を上書きし、在庫を差の分だけ増減する
      const lot = await tx.lot.findFirst({ where: { productId: e.productId, madeOn: today }, orderBy: { id: "asc" } });
      if (lot) {
        await tx.lot.update({
          where: { id: lot.id },
          data: { qtyMade: e.qty, qtyRemaining: Math.max(0, lot.qtyRemaining + (e.qty - lot.qtyMade)) },
        });
      } else if (e.qty > 0) {
        await tx.lot.create({
          data: { productId: e.productId, madeOn: today, expiresOn: expiryDate(today, e.shelfLifeDays), qtyMade: e.qty, qtyRemaining: e.qty },
        });
      }
    }
    return "ok" as const;
  });

  if (result === "closed") return { error: CLOSED_MESSAGE };
  redirect("/?done=production");
}
