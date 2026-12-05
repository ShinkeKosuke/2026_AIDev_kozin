// SCR-07 商品と在庫
import Link from "next/link";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { getStockByProduct } from "@/lib/data/day";
import { AppHeader } from "@/components/AppHeader";
import { TabBar } from "@/components/TabBar";
import { Flash } from "@/components/Flash";
import { ProductsBoard, type ProductRowData } from "./ProductsBoard";
import { ImportDialog } from "./ImportDialog";

export const metadata = { title: "商品と在庫｜はなまる商店" };
export const dynamic = "force-dynamic";

function doneMessage(done?: string, c?: string, u?: string): string | null {
  switch (done) {
    case "created":
      return "商品を登録しました。";
    case "updated":
      return "変更を保存しました。";
    case "stopped":
      return "販売をやめました。製造数・閉店後・注文の一覧には出なくなります。";
    case "resumed":
      return "販売を再開しました。";
    case "imported":
      return `Excel から取り込みました（新しく ${Number(c) || 0}件・上書き ${Number(u) || 0}件）。`;
    default:
      return null;
  }
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ done?: string; c?: string; u?: string }> }) {
  const user = await requireUser();
  const isManager = user.role === "MANAGER";
  const { done, c, u } = await searchParams;
  const [products, stock, settings] = await Promise.all([
    prisma.product.findMany({ orderBy: [{ onSale: "desc" }, { sortOrder: "asc" }, { id: "asc" }] }),
    getStockByProduct(),
    getSettings(),
  ]);
  const onSaleCount = products.filter((p) => p.onSale).length;

  const rows: ProductRowData[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    price: p.price,
    shelfLifeDays: p.shelfLifeDays,
    onlineTarget: p.onlineTarget,
    onSale: p.onSale,
    stock: stock.get(p.id) ?? 0,
    photoPath: p.photoPath,
  }));

  return (
    <>
      <AppHeader
        title="商品と在庫"
        sub={isManager ? `全${onSaleCount}商品・右の数字が今の在庫（−／＋ で直せます）` : `全${onSaleCount}商品・右の数字が今の在庫`}
      />
      <main className="app-main">
        <Flash message={doneMessage(done, c, u)} />
        {isManager && (
          <div className="button-row">
            <Link href="/products/new" className="btn-primary btn-block grow">
              ＋ 商品を追加
            </Link>
            <ImportDialog />
          </div>
        )}
        <ProductsBoard rows={rows} canEdit={isManager} lowStock={settings.lowStockThreshold} />
        {isManager && <p className="muted small">商品を押すと、内容の変更や Instagram 投稿文の下書きができます。</p>}
      </main>
      <TabBar active="products" role={user.role} />
    </>
  );
}
