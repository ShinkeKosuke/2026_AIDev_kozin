// 1日の作業で共通して使うデータの読み出し
import { prisma } from "@/lib/db";

const OPEN_STATUSES = ["RECEIVED", "READY"] as const;

/** 販売中の商品（並び順） */
export function getProductsOnSale() {
  return prisma.product.findMany({ where: { onSale: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
}

/** 商品ごとの今の在庫（製造ロットの残り数の合計） */
export async function getStockByProduct(): Promise<Map<number, number>> {
  const rows = await prisma.lot.groupBy({ by: ["productId"], where: { qtyRemaining: { gt: 0 } }, _sum: { qtyRemaining: true } });
  return new Map(rows.map((r) => [r.productId, r._sum.qtyRemaining ?? 0]));
}

/** 受け取り日が date で、状態が「受付」か「準備完了」の注文の、商品ごとの合計数 */
export async function getReservedByProduct(date: string): Promise<Map<number, number>> {
  const items = await prisma.orderItem.findMany({
    where: { order: { pickupDate: date, status: { in: [...OPEN_STATUSES] } } },
    select: { productId: true, qty: true },
  });
  const map = new Map<number, number>();
  for (const i of items) map.set(i.productId, (map.get(i.productId) ?? 0) + i.qty);
  return map;
}

/** 受け取り日が date のまだお渡ししていない注文（時間の早い順。時間なしは後ろ） */
export async function getOpenOrdersForDate(date: string) {
  const orders = await prisma.order.findMany({
    where: { pickupDate: date, status: { in: [...OPEN_STATUSES] } },
    orderBy: [{ id: "asc" }],
  });
  return orders.sort((a, b) => (a.pickupTime ?? "99:99").localeCompare(b.pickupTime ?? "99:99"));
}

/** 日付 date の閉店後の記録の、商品ごとの売れた数 */
export async function getSoldByProduct(date: string): Promise<Map<number, number>> {
  const rows = await prisma.dailyClosing.findMany({ where: { date }, select: { productId: true, sold: true } });
  return new Map(rows.map((r) => [r.productId, r.sold]));
}

/** 日付 date の売上金額の合計。記録がなければ null */
export async function getSalesTotal(date: string): Promise<number | null> {
  const agg = await prisma.dailyClosing.aggregate({ where: { date }, _sum: { salesAmount: true }, _count: true });
  return agg._count > 0 ? (agg._sum.salesAmount ?? 0) : null;
}

/** 店にある製造ロット（残りが1つ以上）。古い順 */
export function getLotsOnHand(productIds: number[]) {
  return prisma.lot.findMany({
    where: { productId: { in: productIds }, qtyRemaining: { gt: 0 } },
    orderBy: [{ madeOn: "asc" }, { id: "asc" }],
  });
}

export async function isProductionConfirmed(date: string): Promise<boolean> {
  return (await prisma.dailyProduction.count({ where: { date } })) > 0;
}

export async function isClosingConfirmed(date: string): Promise<boolean> {
  return (await prisma.dailyClosing.count({ where: { date } })) > 0;
}
