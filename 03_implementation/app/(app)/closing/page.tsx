// SCR-05 閉店後の残数入力
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { formatJapaneseDate, todayInTokyo } from "@/lib/date";
import { getLotsOnHand, getProductsOnSale, isProductionConfirmed } from "@/lib/data/day";
import { AppHeader } from "@/components/AppHeader";
import { TabBar } from "@/components/TabBar";
import { ClosingForm, ClearDraft, type ClosingRow } from "./ClosingForm";
import { undoClosing } from "./actions";

export const metadata = { title: "残った数を入力｜はなまる商店" };
export const dynamic = "force-dynamic";

export default async function ClosingPage({ searchParams }: { searchParams: Promise<{ undone?: string }> }) {
  const user = await requireUser();
  const { undone } = await searchParams;
  const today = todayInTokyo();
  const dateLabel = formatJapaneseDate();

  const records = await prisma.dailyClosing.findMany({
    where: { date: today },
    include: { product: { select: { name: true, sortOrder: true } } },
  });

  // 確定済み：結果だけを表示する
  if (records.length > 0) {
    records.sort((a, b) => a.product.sortOrder - b.product.sortOrder || a.productId - b.productId);
    const total = records.reduce((s, r) => s + r.salesAmount, 0);
    const carry = records.reduce((s, r) => s + r.carryNext, 0);
    const waste = records.reduce((s, r) => s + r.wasteExpired, 0);
    return (
      <>
        <AppHeader title="残った数を入力" sub={`${dateLabel}・閉店後`} backHref="/" />
        <main className="app-main">
          <ClearDraft date={today} />
          <p className="flash" role="status">
            今日の記録は確定済みです。
          </p>
          <div className="card total-card">
            <p className="muted small">今日の売上</p>
            <p className="total-amount">{total.toLocaleString("ja-JP")}円</p>
            <p className="small">
              明日に回す数 {carry}個・期限切れの廃棄 {waste}個
            </p>
          </div>
          <ul className="closing-list">
            {records.map((r) => (
              <li key={r.id} className="closing-row">
                <div className="closing-head">
                  <span className="qty-name">{r.product.name}</span>
                  <span className="muted small">
                    並べた {r.displayed} → 売れた {r.sold}
                  </span>
                </div>
                <div className="tags">
                  <span className="small">残り {r.leftover}</span>
                  {r.carryNext > 0 && <span className="tag tag-info">明日も販売 {r.carryNext}個</span>}
                  {r.wasteExpired > 0 && <span className="tag tag-warn">廃棄 {r.wasteExpired}個</span>}
                  {r.wasteOther > 0 && <span className="tag">試食・割れなど {r.wasteOther}個</span>}
                </div>
              </li>
            ))}
          </ul>
          {user.role === "MANAGER" && (
            <form action={undoClosing} className="stack">
              <p className="muted small">数をまちがえたときは、確定を取り消して入力し直せます（店長だけ）。</p>
              <button type="submit" className="btn-secondary">
                確定を取り消して入力し直す
              </button>
            </form>
          )}
        </main>
        <TabBar active="home" role={user.role} />
      </>
    );
  }

  const products = await getProductsOnSale();
  const [lots, productionDone] = await Promise.all([getLotsOnHand(products.map((p) => p.id)), isProductionConfirmed(today)]);
  const rows: ClosingRow[] = products.map((p) => ({
    productId: p.id,
    name: p.name,
    price: p.price,
    lots: lots
      .filter((l) => l.productId === p.id)
      .map((l) => ({ id: l.id, madeOn: l.madeOn, expiresOn: l.expiresOn, qty: l.qtyRemaining })),
  }));

  return (
    <>
      <ClosingForm
        date={today}
        dateLabel={dateLabel}
        rows={rows}
        productionDone={productionDone}
        undoneMessage={undone ? "確定を取り消しました。入力し直してください。" : null}
      />
      <TabBar active="home" role={user.role} />
    </>
  );
}
