// SCR-01 ホーム（今日やること）
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { formatJapaneseDate, previousBusinessDay, todayInTokyo, formatShortDate } from "@/lib/date";
import { getSettings } from "@/lib/settings";
import {
  getOpenOrdersForDate,
  getProductsOnSale,
  getSalesTotal,
  getStockByProduct,
  isClosingConfirmed,
  isProductionConfirmed,
} from "@/lib/data/day";
import { TabBar } from "@/components/TabBar";
import { Flash } from "@/components/Flash";
import { logout } from "../login/actions";

export const metadata = { title: "ホーム｜はなまる商店" };
export const dynamic = "force-dynamic";

const DONE_MESSAGES: Record<string, string> = {
  production: "今日の製造数を確定しました。在庫に足しました。",
  closing: "今日の記録を確定しました。おつかれさまでした。",
};

export default async function HomePage({ searchParams }: { searchParams: Promise<{ denied?: string; done?: string }> }) {
  const user = await requireUser();
  const { denied, done } = await searchParams;
  const isManager = user.role === "MANAGER";
  const today = todayInTokyo();
  const settings = await getSettings();
  const prevDay = previousBusinessDay(today, settings.closedWeekdays);

  const [productionDone, closingDone, orders, products, stock, prevSales] = await Promise.all([
    isProductionConfirmed(today),
    isClosingConfirmed(today),
    getOpenOrdersForDate(today),
    getProductsOnSale(),
    getStockByProduct(),
    isManager ? getSalesTotal(prevDay) : Promise.resolve(null),
  ]);

  const lowStock = products
    .map((p) => ({ name: p.name, qty: stock.get(p.id) ?? 0 }))
    .filter((p) => p.qty <= settings.lowStockThreshold);
  const first = orders[0];

  return (
    <>
      <header className="app-header">
        <div className="app-header-top">
          <p className="app-header-sub">
            {formatJapaneseDate()}・{user.name}さん
          </p>
          {isManager && (
            <div className="header-links">
              <Link href="/users" className="header-link">
                利用者 ›
              </Link>
              <Link href="/settings" className="header-link">
                設定 ›
              </Link>
            </div>
          )}
        </div>
        <h1>今日やること</h1>
      </header>
      <main className="app-main">
        {denied && (
          <p className="alert" role="alert">
            この画面は店長だけが使えます。
          </p>
        )}
        <Flash message={done ? DONE_MESSAGES[done] : null} />

        <Link href="/production" className="task-card">
          <span className="task-when">朝</span>
          <span className="task-body">
            <span className="task-title">今日の製造数を決める</span>
            {productionDone ? <span className="state-done">✓ 確定済み</span> : <span className="state-todo">まだ</span>}
          </span>
          <span className="task-arrow" aria-hidden>›</span>
        </Link>

        <Link href="/orders" className="task-card">
          <span className="task-when">注文</span>
          <span className="task-body">
            <span className="task-title">今日お渡しする注文　{orders.length}件</span>
            <span className="task-sub">
              {first
                ? `${first.pickupTime ?? "時間の指定なし"} ${first.customerName}さん${orders.length > 1 ? " ほか" : ""}`
                : "今日お渡しする注文はありません"}
            </span>
          </span>
          <span className="task-arrow" aria-hidden>›</span>
        </Link>

        <Link href="/closing" className="task-card">
          <span className="task-when">閉店後</span>
          <span className="task-body">
            <span className="task-title">残った数を入力</span>
            {closingDone ? <span className="state-done">✓ 入力済み</span> : <span className="task-sub">閉店後に入力します</span>}
          </span>
          <span className="task-arrow" aria-hidden>›</span>
        </Link>

        {lowStock.length > 0 && (
          <div className="notice" role="note">
            <p className="notice-title">在庫が少ない商品（{settings.lowStockThreshold}個以下）</p>
            <p className="notice-body">
              {lowStock
                .slice(0, 3)
                .map((p) => `${p.name} ${p.qty}個`)
                .join("、")}
              {lowStock.length > 3 && ` ほか${lowStock.length - 3}件`}
            </p>
          </div>
        )}

        {isManager && (
          <div className="card sales-mini">
            <div>
              <p className="muted small">昨日の売上（{formatShortDate(prevDay)}）</p>
              <p className="sales-mini-amount">{prevSales === null ? "記録がありません" : `${prevSales.toLocaleString("ja-JP")}円`}</p>
            </div>
            <Link href="/sales" className="header-link">
              くわしく見る ›
            </Link>
          </div>
        )}

        <Link href="/orders/new" className="btn-primary btn-block">
          ＋ 電話注文を登録する
        </Link>

        <form action={logout} className="logout">
          <button type="submit" className="btn-text">
            ログアウト
          </button>
        </form>
      </main>
      <TabBar active="home" role={user.role} />
    </>
  );
}
