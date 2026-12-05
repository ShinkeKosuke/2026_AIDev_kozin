// SCR-02 今日の製造数
import { requireUser } from "@/lib/auth/session";
import { formatJapaneseDate, previousBusinessDay, todayInTokyo } from "@/lib/date";
import { getSettings } from "@/lib/settings";
import { getProductsOnSale, getReservedByProduct, getSoldByProduct, isClosingConfirmed } from "@/lib/data/day";
import { prisma } from "@/lib/db";
import { defaultProductionQty } from "@/lib/rules/production";
import { TabBar } from "@/components/TabBar";
import { ProductionForm, type ProductionRow } from "./ProductionForm";

export const metadata = { title: "今日の製造数｜はなまる商店" };
export const dynamic = "force-dynamic";

export default async function ProductionPage() {
  const user = await requireUser();
  const today = todayInTokyo();
  const { closedWeekdays } = await getSettings();
  const prevDay = previousBusinessDay(today, closedWeekdays);

  const [products, prevSold, reserved, closed, confirmed] = await Promise.all([
    getProductsOnSale(),
    getSoldByProduct(prevDay),
    getReservedByProduct(today),
    isClosingConfirmed(today),
    prisma.dailyProduction.findMany({ where: { date: today }, select: { productId: true, qty: true } }),
  ]);
  const confirmedQty = new Map(confirmed.map((c) => [c.productId, c.qty]));

  const rows: ProductionRow[] = products.map((p) => {
    const sold = prevSold.get(p.id) ?? 0;
    const res = reserved.get(p.id) ?? 0;
    return {
      productId: p.id,
      name: p.name,
      prevSold: sold,
      reserved: res,
      initial: confirmedQty.get(p.id) ?? defaultProductionQty(sold, res),
    };
  });

  return (
    <>
      <ProductionForm
        dateLabel={formatJapaneseDate()}
        rows={rows}
        alreadyConfirmed={confirmed.length > 0}
        readOnly={closed}
      />
      <TabBar active="home" role={user.role} />
    </>
  );
}
