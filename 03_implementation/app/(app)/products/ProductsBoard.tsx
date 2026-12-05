"use client";
// SCR-07 商品の一覧と在庫の −／＋（店長だけ）。直したら「元にもどす」を5秒出す
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adjustStock } from "./actions";

export type ProductRowData = {
  id: number;
  name: string;
  price: number;
  shelfLifeDays: number;
  onlineTarget: boolean;
  onSale: boolean;
  stock: number;
  photoPath: string | null;
};

type Toast = { text: string; undo?: { productId: number; diff: 1 | -1; lotId: number } };
const UNDO_MS = 5000;

export function ProductsBoard({ rows, canEdit, lowStock }: { rows: ProductRowData[]; canEdit: boolean; lowStock: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [stock, setStock] = useState<Record<number, number>>(() => Object.fromEntries(rows.map((r) => [r.id, r.stock])));
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setStock(Object.fromEntries(rows.map((r) => [r.id, r.stock]))), [rows]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function showToast(t: Toast) {
    if (timer.current) clearTimeout(timer.current);
    setToast(t);
    timer.current = setTimeout(() => setToast(null), UNDO_MS);
  }

  function change(productId: number, diff: 1 | -1, lotId?: number) {
    startTransition(async () => {
      const res = await adjustStock(productId, diff, lotId);
      if (res.ok) {
        setStock((s) => ({ ...s, [productId]: res.stock }));
        showToast(lotId !== undefined ? { text: "元にもどしました" } : { text: "在庫を直しました", undo: { productId, diff: diff === 1 ? -1 : 1, lotId: res.lotId } });
      } else {
        showToast({ text: res.message });
        router.refresh();
      }
    });
  }

  return (
    <>
      <ul className="product-list">
        {rows.map((r) => {
          const qty = stock[r.id] ?? 0;
          const low = r.onSale && qty <= lowStock;
          const info = (
            <>
              <span className="qty-name">
                {r.name}
                {!r.onSale && <span className="tag tag-gray tag-inline">販売をやめた商品</span>}
              </span>
              <span className="product-meta">
                <span>¥{r.price.toLocaleString("ja-JP")}</span>
                <span>賞味期限 製造から{r.shelfLifeDays}日</span>
                {r.onlineTarget && <span className="tag tag-info">ネット出品候補</span>}
              </span>
            </>
          );
          return (
            <li key={r.id} className={r.onSale ? "product-row" : "product-row product-stopped"}>
              {r.photoPath ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={r.photoPath} alt="" className="product-thumb" width={48} height={48} loading="lazy" />
              ) : (
                <span className="product-thumb product-thumb-empty" aria-hidden />
              )}
              {canEdit ? (
                <Link href={`/products/${r.id}`} className="product-info" aria-label={`${r.name}を変更する`}>
                  {info}
                </Link>
              ) : (
                <div className="product-info">{info}</div>
              )}
              <div className={canEdit ? "stepper" : "stock-only"}>
                {canEdit && (
                  <button type="button" aria-label={`${r.name}の在庫を1つ減らす`} disabled={pending || qty <= 0} onClick={() => change(r.id, -1)}>
                    −
                  </button>
                )}
                <span className={low ? "stock-num stock-low" : "stock-num"} aria-label={`在庫 ${qty}個${low ? "（少ない）" : ""}`}>
                  {qty}
                </span>
                {canEdit && (
                  <button type="button" aria-label={`${r.name}の在庫を1つ増やす`} disabled={pending} onClick={() => change(r.id, 1)}>
                    ＋
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              className="toast-undo"
              disabled={pending}
              onClick={() => {
                const u = toast.undo!;
                setToast(null);
                change(u.productId, u.diff, u.lotId);
              }}
            >
              元にもどす
            </button>
          )}
        </div>
      )}
    </>
  );
}
