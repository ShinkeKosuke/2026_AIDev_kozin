"use client";
// SCR-03 電話注文の登録・変更：入力フォーム
import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ORDER_LIMITS, checkPickupDate, isValidPhone, orderTotal } from "@/lib/rules/orders";
import { formatShortDate, formatYmdJapanese } from "@/lib/date";
import { cancelOrder, saveOrder, type OrderFormState } from "./actions";

export type PickableProduct = { id: number; name: string; price: number; stock: number };

export type OrderFormValues = {
  customerName: string;
  phone: string;
  items: { productId: number; qty: number }[];
  pickupDate: string;
  pickupTime: string;
  memo: string;
};

type Props = {
  orderId?: number;
  products: PickableProduct[];
  /** 変更のとき：登録時の価格（商品ID → 円） */
  keptPrices?: Record<number, number>;
  initial: OrderFormValues;
  today: string;
  tomorrow: string;
  closedWeekdays: number[];
  timeSlots: string[];
};

export function OrderForm({ orderId, products, keptPrices = {}, initial, today, tomorrow, closedWeekdays, timeSlots }: Props) {
  const router = useRouter();
  const editing = orderId !== undefined;
  const [state, action, pending] = useActionState<OrderFormState, FormData>(saveOrder, {});
  const [v, setV] = useState<OrderFormValues>(initial);
  const pickerRef = useRef<HTMLDialogElement>(null);
  const backRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLDialogElement>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const byId = new Map(products.map((p) => [p.id, p]));
  const priceOf = (id: number) => keptPrices[id] ?? byId.get(id)?.price ?? 0;
  const nameOf = (id: number) => byId.get(id)?.name ?? "（販売をやめた商品）";
  const totals = orderTotal(v.items.map((i) => ({ qty: i.qty, price: priceOf(i.productId) })));
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  const notAdded = products.filter((p) => !v.items.some((i) => i.productId === p.id));

  // 入力中のチェック（欄を離れたあとに出す）。最終的なチェックはサーバーで行う
  const live: OrderFormState["fieldErrors"] = {};
  if (touched.customerName && (v.customerName.trim() === "" || v.customerName.trim().length > ORDER_LIMITS.nameMax)) live.customerName = "お名前を入れてください";
  if (touched.phone && !isValidPhone(v.phone)) live.phone = "電話番号を正しく入れてください";
  if (v.memo.length > ORDER_LIMITS.memoMax) live.memo = `メモは${ORDER_LIMITS.memoMax}文字までにしてください`;
  const dateErr = checkPickupDate(v.pickupDate, today, closedWeekdays);
  if (touched.pickupDate && dateErr) live.pickupDate = dateErr === "closed" ? "定休日は受け取り日にできません" : "受け取り日をえらんでください";
  const errors = { ...state.fieldErrors, ...live };

  function setQty(productId: number, qty: number) {
    setV((cur) => ({
      ...cur,
      // 0 にしたらその行を消す
      items: qty <= 0 ? cur.items.filter((i) => i.productId !== productId) : cur.items.map((i) => (i.productId === productId ? { ...i, qty: Math.min(ORDER_LIMITS.qtyMax, qty) } : i)),
    }));
  }
  function addProduct(productId: number) {
    setV((cur) => ({ ...cur, items: [...cur.items, { productId, qty: 1 }] }));
    pickerRef.current?.close();
  }
  function onBack() {
    if (dirty) backRef.current?.showModal();
    else router.push("/orders");
  }

  const isClosed = (d: string) => checkPickupDate(d, today, closedWeekdays) === "closed";
  const chips = [
    { label: "今日", date: today },
    { label: "明日", date: tomorrow },
  ];
  const custom = v.pickupDate !== today && v.pickupDate !== tomorrow;

  return (
    <>
      <AppHeader
        title={editing ? "注文を変更する" : "注文を登録する"}
        sub="電話注文・取り置き"
        backSlot={
          <button type="button" className="back-link" onClick={onBack}>
            ‹ もどる
          </button>
        }
      />
      <main className="app-main">
        {state.error && (
          <p className="alert" role="alert">
            {state.error}
          </p>
        )}
        <form action={action} className="stack">
          {editing && <input type="hidden" name="orderId" value={orderId} />}

          <section className="form-section">
            <h2 className="section-title">お客様</h2>
            <div className="field">
              <label htmlFor="customerName">お名前</label>
              <input
                id="customerName"
                name="customerName"
                className={errors.customerName ? "input invalid" : "input"}
                maxLength={ORDER_LIMITS.nameMax}
                autoComplete="off"
                value={v.customerName}
                onChange={(e) => setV({ ...v, customerName: e.target.value })}
                onBlur={() => setTouched((t) => ({ ...t, customerName: true }))}
                aria-invalid={errors.customerName ? true : undefined}
                aria-describedby={errors.customerName ? "customerName-err" : undefined}
              />
              {errors.customerName && <p id="customerName-err" className="field-error">{errors.customerName}</p>}
            </div>
            <div className="field">
              <label htmlFor="phone">電話番号</label>
              <input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                className={errors.phone ? "input invalid" : "input"}
                maxLength={20}
                autoComplete="off"
                placeholder="090-1234-5678"
                value={v.phone}
                onChange={(e) => setV({ ...v, phone: e.target.value })}
                onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
                aria-invalid={errors.phone ? true : undefined}
                aria-describedby={errors.phone ? "phone-err" : undefined}
              />
              {errors.phone && <p id="phone-err" className="field-error">{errors.phone}</p>}
            </div>
          </section>

          <section className="form-section">
            <h2 className="section-title">商品と数</h2>
            {v.items.length === 0 && <p className="muted small">まだ商品がありません。「＋ 商品を追加」から選んでください。</p>}
            <ul className="qty-list">
              {v.items.map((i) => {
                const p = byId.get(i.productId);
                const short = v.pickupDate === today && p !== undefined && i.qty > p.stock;
                return (
                  <li key={i.productId} className="qty-row qty-row-wrap">
                    <div className="qty-info">
                      <span className="qty-name">{nameOf(i.productId)}</span>
                      <span className="muted small">{priceOf(i.productId).toLocaleString("ja-JP")}円</span>
                      {short && <span className="warn-text">今日の在庫より多い数です（在庫 {p.stock}個）。登録はできます。</span>}
                    </div>
                    <div className="stepper">
                      <button type="button" aria-label={`${nameOf(i.productId)}を1つ減らす`} onClick={() => setQty(i.productId, i.qty - 1)}>
                        −
                      </button>
                      <input
                        name={`item_${i.productId}`}
                        className="input qty-input"
                        inputMode="numeric"
                        aria-label={`${nameOf(i.productId)}の数`}
                        value={i.qty}
                        onChange={(e) => {
                          const n = Number(e.target.value.replace(/[^0-9]/g, "").slice(0, 2));
                          setV((cur) => ({ ...cur, items: cur.items.map((x) => (x.productId === i.productId ? { ...x, qty: n } : x)) }));
                        }}
                        onBlur={() => i.qty <= 0 && setQty(i.productId, 0)}
                      />
                      <button type="button" aria-label={`${nameOf(i.productId)}を1つ増やす`} onClick={() => setQty(i.productId, i.qty + 1)}>
                        ＋
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            {errors.items && <p className="field-error">{errors.items}</p>}
            {notAdded.length > 0 && (
              <button type="button" className="btn-secondary" onClick={() => pickerRef.current?.showModal()}>
                ＋ 商品を追加
              </button>
            )}
          </section>

          <section className="form-section">
            <h2 className="section-title">受け取り</h2>
            <div className="field">
              <span className="field-label" id="pickupDate-label">
                受け取り日
              </span>
              <div className="chips" role="group" aria-labelledby="pickupDate-label">
                {chips.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    className={v.pickupDate === c.date ? "chip active" : "chip"}
                    aria-pressed={v.pickupDate === c.date}
                    disabled={isClosed(c.date)}
                    onClick={() => setV({ ...v, pickupDate: c.date })}
                  >
                    {c.label}（{formatShortDate(c.date)}）{isClosed(c.date) && " 定休日"}
                  </button>
                ))}
                <label className={custom ? "chip chip-date active" : "chip chip-date"}>
                  日を選ぶ
                  <input
                    type="date"
                    className="chip-date-input"
                    min={today}
                    value={v.pickupDate}
                    onChange={(e) => {
                      setV({ ...v, pickupDate: e.target.value });
                      setTouched((t) => ({ ...t, pickupDate: true }));
                    }}
                  />
                </label>
              </div>
              <input type="hidden" name="pickupDate" value={v.pickupDate} />
              <p className="small">{/^\d{4}-\d{2}-\d{2}$/.test(v.pickupDate) ? `${formatYmdJapanese(v.pickupDate)} にお渡し` : ""}</p>
              {errors.pickupDate && <p className="field-error">{errors.pickupDate}</p>}
            </div>
            <div className="field">
              <label htmlFor="pickupTime">受け取り時間（なくてもOK）</label>
              <select id="pickupTime" name="pickupTime" className="input" value={v.pickupTime} onChange={(e) => setV({ ...v, pickupTime: e.target.value })}>
                <option value="">時間の指定なし</option>
                {timeSlots.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="form-section">
            <div className="field">
              <label htmlFor="memo">メモ（なくてもOK）</label>
              <textarea
                id="memo"
                name="memo"
                className={errors.memo ? "input textarea invalid" : "input textarea"}
                rows={2}
                placeholder="例：箱に入れてほしい"
                value={v.memo}
                onChange={(e) => setV({ ...v, memo: e.target.value })}
              />
              <p className="muted small">
                {v.memo.length}／{ORDER_LIMITS.memoMax}文字
              </p>
              {errors.memo && <p className="field-error">{errors.memo}</p>}
            </div>
          </section>

          <div className="card total-row">
            <span>合計 {totals.count}点</span>
            <span className="total-amount">¥{totals.amount.toLocaleString("ja-JP")}</span>
          </div>

          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "保存しています…" : editing ? "変更を保存する" : "登録する"}
          </button>
        </form>

        {editing && (
          <button type="button" className="btn-text btn-danger-text" onClick={() => cancelRef.current?.showModal()}>
            この注文を取り消す
          </button>
        )}
      </main>

      <dialog ref={pickerRef} className="dialog">
        <h2 className="dialog-title">商品を追加</h2>
        <ul className="pick-list">
          {notAdded.map((p) => (
            <li key={p.id}>
              <button type="button" className="pick-item" onClick={() => addProduct(p.id)}>
                <span>{p.name}</span>
                <span className="muted small">{p.price.toLocaleString("ja-JP")}円</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="dialog-actions">
          <button type="button" className="btn-secondary" onClick={() => pickerRef.current?.close()}>
            閉じる
          </button>
        </div>
      </dialog>

      <dialog ref={backRef} className="dialog">
        <p>入れた内容が消えますが、もどりますか？</p>
        <div className="dialog-actions">
          <button type="button" className="btn-secondary" onClick={() => backRef.current?.close()}>
            このまま入力する
          </button>
          <button type="button" className="btn-primary" onClick={() => router.push("/orders")}>
            もどる
          </button>
        </div>
      </dialog>

      {editing && (
        <dialog ref={cancelRef} className="dialog">
          <p>この注文を取り消しますか？</p>
          <form action={cancelOrder} className="dialog-actions">
            <input type="hidden" name="orderId" value={orderId} />
            <button type="button" className="btn-secondary" onClick={() => cancelRef.current?.close()}>
              やめる
            </button>
            <button type="submit" className="btn-primary btn-danger">
              取り消す
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
