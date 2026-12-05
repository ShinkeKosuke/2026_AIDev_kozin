// 注文フォームに渡す共通のデータ（商品・在庫・日付・定休日・時間の選択肢）
import { addDays, todayInTokyo } from "@/lib/date";
import { getSettings } from "@/lib/settings";
import { getProductsOnSale, getStockByProduct } from "@/lib/data/day";
import { pickupTimeSlots } from "@/lib/rules/orders";
import type { PickableProduct } from "./OrderForm";

export async function getOrderFormContext() {
  const today = todayInTokyo();
  const [{ closedWeekdays }, products, stock] = await Promise.all([getSettings(), getProductsOnSale(), getStockByProduct()]);
  const pickable: PickableProduct[] = products.map((p) => ({ id: p.id, name: p.name, price: p.price, stock: stock.get(p.id) ?? 0 }));
  return { today, tomorrow: addDays(today, 1), closedWeekdays, products: pickable, timeSlots: pickupTimeSlots() };
}
