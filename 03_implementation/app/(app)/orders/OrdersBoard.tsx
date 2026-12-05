"use client";
// SCR-04 注文一覧：注文カードと、状態を進めるボタン・「元にもどす」
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { STATUS_LABELS, isEditable, nextStatus, type OrderStatusCode } from "@/lib/rules/orders";
import { changeOrderStatus } from "./actions";

export type OrderCardData = {
  id: number;
  customerName: string;
  pickupDate: string;
  pickupLabel: string;
  status: OrderStatusCode;
  items: string;
  memo: string | null;
  total: number;
};

type Props = {
  overdue: OrderCardData[];
  todayOpen: OrderCardData[];
  todayDone: OrderCardData[];
  upcoming: OrderCardData[];
};

type Toast = { text: string; undo?: { id: number; from: OrderStatusCode; to: OrderStatusCode } };

const UNDO_MS = 5000;
const DONE_TEXT: Partial<Record<OrderStatusCode, string>> = {
  READY: "準備完了にしました",
  HANDED_OVER: "お渡し済みにしました",
};
const BUTTON_TEXT: Partial<Record<OrderStatusCode, string>> = {
  RECEIVED: "準備できた",
  READY: "お渡し済みにする",
};

function StatusTag({ status }: { status: OrderStatusCode }) {
  const cls = status === "RECEIVED" ? "tag tag-warn" : status === "READY" ? "tag tag-info" : "tag tag-gray";
  return <span className={cls}>{STATUS_LABELS[status]}</span>;
}

export function OrdersBoard({ overdue, todayOpen, todayDone, upcoming }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function showToast(t: Toast) {
    if (timer.current) clearTimeout(timer.current);
    setToast(t);
    timer.current = setTimeout(() => setToast(null), UNDO_MS);
  }

  function change(id: number, from: OrderStatusCode, to: OrderStatusCode, isUndo = false) {
    startTransition(async () => {
      const res = await changeOrderStatus(id, from, to);
      if (res.ok) {
        showToast(isUndo ? { text: "元にもどしました" } : { text: DONE_TEXT[to] ?? "変更しました", undo: { id, from: to, to: from } });
      } else {
        showToast({ text: res.message });
      }
      router.refresh();
    });
  }

  function renderCard(o: OrderCardData, showButton: boolean) {
    const next = nextStatus(o.status);
    const editable = isEditable(o.status);
    const body = (
      <>
        <div className="order-head">
          <span className="qty-name">{o.customerName} 様</span>
          <StatusTag status={o.status} />
        </div>
        <p className="order-when">{o.pickupLabel}</p>
        <p className="order-items">{o.items}</p>
        {o.memo && <p className="muted small">メモ：{o.memo}</p>}
        <p className="muted small">
          電話・¥{o.total.toLocaleString("ja-JP")}
        </p>
      </>
    );
    return (
      <li key={o.id} className={o.status === "HANDED_OVER" ? "order-card order-done" : "order-card"}>
        {editable ? (
          <Link href={`/orders/${o.id}`} className="order-link" aria-label={`${o.customerName}様の注文を変更する`}>
            {body}
          </Link>
        ) : (
          <div className="order-link">{body}</div>
        )}
        {showButton && next && (
          <button type="button" className={next === "READY" ? "btn-secondary btn-small" : "btn-primary btn-small"} disabled={pending} onClick={() => change(o.id, o.status, next)}>
            {BUTTON_TEXT[o.status]}
          </button>
        )}
      </li>
    );
  }

  return (
    <>
      {overdue.length > 0 && (
        <section className="stack-sm">
          <h2 className="section-title section-warn">受け取りがまだの注文</h2>
          <ul className="order-list">
            {overdue.map((o) => renderCard(o, true))}
          </ul>
        </section>
      )}

      <section className="stack-sm">
        <h2 className="section-title">今日お渡し</h2>
        {todayOpen.length + todayDone.length === 0 ? (
          <p className="muted small">今日お渡しする注文はありません</p>
        ) : (
          <ul className="order-list">
            {todayOpen.map((o) => renderCard(o, true))}
            {todayDone.map((o) => renderCard(o, false))}
          </ul>
        )}
      </section>

      {upcoming.length > 0 && (
        <section className="stack-sm">
          <h2 className="section-title">明日以降</h2>
          <ul className="order-list">
            {upcoming.map((o) => renderCard(o, false))}
          </ul>
        </section>
      )}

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
                change(u.id, u.from, u.to, true);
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
