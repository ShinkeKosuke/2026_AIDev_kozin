// SCR-04 注文一覧
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { addDays, formatShortDate, nextBusinessDay, todayInTokyo, formatYmdJapanese } from "@/lib/date";
import { getSettings } from "@/lib/settings";
import { getReservedByProduct } from "@/lib/data/day";
import { AppHeader } from "@/components/AppHeader";
import { TabBar } from "@/components/TabBar";
import { Flash } from "@/components/Flash";
import { ORDER_LIMITS, type OrderStatusCode } from "@/lib/rules/orders";
import { OrdersBoard, type OrderCardData } from "./OrdersBoard";

export const metadata = { title: "注文｜はなまる商店" };
export const dynamic = "force-dynamic";

const DONE: Record<string, { text: string; tone: "ok" | "error" }> = {
  created: { text: "注文を登録しました。", tone: "ok" },
  updated: { text: "注文を変更しました。", tone: "ok" },
  cancelled: { text: "注文を取り消しました。", tone: "ok" },
  locked: { text: "この注文は、受け渡し済みか取り消し済みのため変更できません。", tone: "error" },
};

const byTime = (a: { pickupTime: string | null; id: number }, b: { pickupTime: string | null; id: number }) =>
  (a.pickupTime ?? "99:99").localeCompare(b.pickupTime ?? "99:99") || a.id - b.id;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const user = await requireUser();
  const { done } = await searchParams;
  const today = todayInTokyo();
  const { closedWeekdays } = await getSettings();
  const nextDay = nextBusinessDay(today, closedWeekdays);

  const [orders, products, nextDayReserved] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: { not: "CANCELLED" },
        OR: [
          // 受け取りがまだの注文（受け取り日を過ぎている）
          { pickupDate: { lt: today }, status: { in: ["RECEIVED", "READY"] } },
          // 今日お渡し（受け渡し済みも、その日のうちは残す）
          { pickupDate: today },
          // 明日以降（30日先まで）
          { pickupDate: { gt: today, lte: addDays(today, ORDER_LIMITS.pickupDaysAhead) }, status: { in: ["RECEIVED", "READY"] } },
        ],
      },
      include: { items: { include: { product: { select: { name: true, sortOrder: true } } }, orderBy: { id: "asc" } } },
      orderBy: [{ pickupDate: "asc" }, { id: "asc" }],
    }),
    prisma.product.findMany({ select: { id: true, name: true, sortOrder: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    getReservedByProduct(nextDay),
  ]);

  const toCard = (o: (typeof orders)[number]): OrderCardData => ({
    id: o.id,
    customerName: o.customerName,
    pickupDate: o.pickupDate,
    pickupLabel: o.pickupDate === today ? (o.pickupTime ?? "時間指定なし") : `${formatYmdJapanese(o.pickupDate)}${o.pickupTime ? ` ${o.pickupTime}` : ""}`,
    status: o.status as OrderStatusCode,
    items: o.items.map((i) => `${i.product.name} ${i.qty}`).join("・"),
    memo: o.memo,
    total: o.total,
  });

  const overdue = orders.filter((o) => o.pickupDate < today).map(toCard);
  const todays = orders.filter((o) => o.pickupDate === today);
  const todayOpen = todays.filter((o) => o.status !== "HANDED_OVER").sort(byTime).map(toCard);
  const todayDone = todays.filter((o) => o.status === "HANDED_OVER").sort(byTime).map(toCard);
  const upcoming = orders.filter((o) => o.pickupDate > today).sort((a, b) => a.pickupDate.localeCompare(b.pickupDate) || byTime(a, b)).map(toCard);
  const reservedLines = products.filter((p) => nextDayReserved.has(p.id)).map((p) => ({ name: p.name, qty: nextDayReserved.get(p.id)! }));
  const flash = done ? DONE[done] : undefined;

  return (
    <>
      <AppHeader title="注文" sub="電話注文・取り置き" />
      <main className="app-main">
        <Flash message={flash?.text} tone={flash?.tone} />
        {orders.length === 0 ? (
          <p className="card muted">注文はまだありません</p>
        ) : (
          <OrdersBoard overdue={overdue} todayOpen={todayOpen} todayDone={todayDone} upcoming={upcoming} />
        )}

        {reservedLines.length > 0 && (
          <div className="card">
            <p className="section-title">
              {nextDay === addDays(today, 1) ? "明日" : formatYmdJapanese(nextDay)}（{formatShortDate(nextDay)}）作る数に足す分
            </p>
            <ul className="plain-list">
              {reservedLines.map((l) => (
                <li key={l.name} className="plain-row">
                  <span>{l.name}</span>
                  <span className="qty-name">＋{l.qty}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Link href="/orders/new" className="btn-primary btn-block">
          ＋ 電話注文を登録する
        </Link>
      </main>
      <TabBar active="orders" role={user.role} />
    </>
  );
}
