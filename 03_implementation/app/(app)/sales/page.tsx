// SCR-06 売上（店長だけ）
import Link from "next/link";
import { requireManager } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { todayInTokyo } from "@/lib/date";
import { getSettings } from "@/lib/settings";
import { isClosingConfirmed } from "@/lib/data/day";
import { PERIODS, dailySeries, parsePeriod, periodRange, productSummary, totalAmount } from "@/lib/rules/sales";
import { AppHeader } from "@/components/AppHeader";
import { TabBar } from "@/components/TabBar";
import { Flash } from "@/components/Flash";
import { SalesChart } from "./SalesChart";

export const metadata = { title: "売上｜はなまる商店" };
export const dynamic = "force-dynamic";

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ p?: string; done?: string }> }) {
  const user = await requireManager();
  const { p, done } = await searchParams;
  const period = parsePeriod(p);
  const today = todayInTokyo();
  const { closedWeekdays } = await getSettings();
  const range = periodRange(period, today, await isClosingConfirmed(today), closedWeekdays);

  const [records, products] = await Promise.all([
    prisma.dailyClosing.findMany({
      where: { date: { gte: range.from, lte: range.to } },
      select: { date: true, productId: true, sold: true, salesAmount: true, wasteExpired: true, wasteOther: true },
    }),
    prisma.product.findMany({ select: { id: true, name: true, onSale: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
  ]);

  const total = totalAmount(records);
  // 販売中の商品と、販売をやめていても期間内に記録がある商品
  const recorded = new Set(records.map((r) => r.productId));
  const summary = productSummary(records, products.filter((x) => x.onSale || recorded.has(x.id)));
  const top = summary.filter((s) => s.sold > 0).slice(0, 3);
  const waste = summary.reduce((t, s) => ({ expired: t.expired + s.wasteExpired, other: t.other + s.wasteOther }), { expired: 0, other: 0 });

  return (
    <>
      <AppHeader title="売上" sub="閉店後の入力から自動で集計" />
      <main className="app-main">
        <Flash message={done === "closing" ? "今日の記録を確定しました。おつかれさまでした。" : null} />

        <nav className="segmented" aria-label="期間">
          {PERIODS.map((x) => (
            <Link key={x.key} href={`/sales?p=${x.key}`} className={x.key === period ? "seg active" : "seg"} aria-current={x.key === period ? "page" : undefined}>
              {x.label}
            </Link>
          ))}
        </nav>

        <div className="card total-card">
          <p className="muted small">{range.label}</p>
          <p className="total-amount">{total.toLocaleString("ja-JP")}円</p>
        </div>

        {records.length === 0 ? (
          <p className="card muted">この期間の記録はまだありません。</p>
        ) : (
          <>
            {period !== "day" && (
              <div className="card">
                <SalesChart points={dailySeries(records, range, closedWeekdays)} today={today} mode={period} />
              </div>
            )}

            <div className="card stack-sm">
              <p className="section-title">よく売れた商品</p>
              <ol className="rank-list">
                {top.map((s, i) => (
                  <li key={s.productId} className="rank-row">
                    <span className="rank-no">{i + 1}</span>
                    <span className="rank-name">{s.name}</span>
                    <span className="rank-num">
                      {s.sold}個・{s.amount.toLocaleString("ja-JP")}円
                    </span>
                  </li>
                ))}
              </ol>
              <details className="all-products">
                <summary>全{summary.length}商品を見る ›</summary>
                <table className="sales-table">
                  <thead>
                    <tr>
                      <th scope="col">商品</th>
                      <th scope="col">売れた数</th>
                      <th scope="col">金額</th>
                      <th scope="col">廃棄</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.map((s) => (
                      <tr key={s.productId}>
                        <td>{s.name}</td>
                        <td>{s.sold}</td>
                        <td>{s.amount.toLocaleString("ja-JP")}円</td>
                        <td>{s.wasteExpired + s.wasteOther}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="small">
                  廃棄した数：期限切れ {waste.expired}個・試食や割れなど {waste.other}個
                </p>
              </details>
            </div>
          </>
        )}
      </main>
      <TabBar active="sales" role={user.role} />
    </>
  );
}
