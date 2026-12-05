"use client";
// SCR-05 閉店後の残数入力：入力フォーム。計算は lib/rules/closing.ts（サーバーと同じ関数）で行う
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { computeClosing, displayedCount, groupByExpiry, type LotOnHand } from "@/lib/rules/closing";
import { formatShortDate } from "@/lib/date";
import { confirmClosing, type ClosingState } from "./actions";

export type ClosingRow = {
  productId: number;
  name: string;
  price: number;
  lots: LotOnHand[];
};

type Props = {
  date: string;
  dateLabel: string;
  rows: ClosingRow[];
  productionDone: boolean;
  undoneMessage: string | null;
};

type Draft = { leftover: Record<number, string>; waste: Record<number, string> };

const draftKey = (date: string) => `hanamaru:closing:${date}`;
const digits = (s: string) => s.replace(/[^0-9]/g, "").slice(0, 4);

/** 確定後に、端末に一時保存した入力を消す */
export function ClearDraft({ date }: { date: string }) {
  useEffect(() => {
    try {
      localStorage.removeItem(draftKey(date));
    } catch {}
  }, [date]);
  return null;
}

export function ClosingForm({ date, dateLabel, rows, productionDone, undoneMessage }: Props) {
  const [state, action, pending] = useActionState<ClosingState, FormData>(confirmClosing, {});
  const [draft, setDraft] = useState<Draft>({ leftover: {}, waste: {} });
  const [loaded, setLoaded] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  // 入力中の数は端末に一時保存し、もどっても消えないようにする
  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey(date));
      if (saved) setDraft(JSON.parse(saved) as Draft);
    } catch {}
    setLoaded(true);
  }, [date]);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(draftKey(date), JSON.stringify(draft));
    } catch {}
  }, [draft, date, loaded]);

  const computed = useMemo(
    () =>
      rows.map((r) => {
        const displayed = displayedCount(r.lots);
        const leftoverText = draft.leftover[r.productId] ?? "";
        const leftover = leftoverText === "" ? (displayed === 0 ? 0 : null) : Number(leftoverText);
        const wasteOther = Number(draft.waste[r.productId] || "0");
        const res = leftover === null ? null : computeClosing({ date, lots: r.lots, leftover, wasteOther, price: r.price });
        return { row: r, displayed, leftover, res };
      }),
    [rows, draft, date],
  );

  const missing = computed.filter((c) => c.leftover === null).length;
  const totals = computed.reduce(
    (t, c) => (c.res?.ok ? { sales: t.sales + c.res.result.salesAmount, carry: t.carry + c.res.result.carryNext, waste: t.waste + c.res.result.wasteExpired } : t),
    { sales: 0, carry: 0, waste: 0 },
  );
  const wasteTotal = Object.values(draft.waste).reduce((s, v) => s + Number(v || "0"), 0);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (missing > 0) {
      e.preventDefault();
      setClientError(`残りが入っていない商品があります（${missing}件）。0のときは0を入れてください。`);
      return;
    }
    if (computed.some((c) => c.res && !c.res.ok)) {
      e.preventDefault();
      setClientError("入れた数を確かめてください。");
      return;
    }
    setClientError(null);
  }

  const topError = clientError ?? state.error;

  return (
    <>
      <AppHeader title="残った数を入力" sub={`${dateLabel}・閉店後`} backHref="/" />
      <main className="app-main">
        {undoneMessage && (
          <p className="flash" role="status">
            {undoneMessage}
          </p>
        )}
        <p className="note">
          残った数を入れるだけ。売上と、残りを「明日も販売」か「廃棄」かは自動で分けます。まだ受け取りに来ていない取り置き品も、残りに含めて数えてください。
        </p>
        {!productionDone && (
          <p className="alert" role="alert">
            今日の製造数がまだ確定していません。製造数0として計算します。
          </p>
        )}
        {topError && (
          <p className="alert" role="alert">
            {topError}
          </p>
        )}

        <form action={action} onSubmit={onSubmit} className="stack">
          <ul className="closing-list">
            {computed.map(({ row, displayed, res }) => {
              const id = `leftover_${row.productId}`;
              const localErr =
                res && !res.ok
                  ? res.error === "leftoverRange"
                    ? `並べた数（${displayed}個）より多くは入れられません。`
                    : "試食・割れなどが、残りと合わせて並べた数をこえています。"
                  : null;
              const err = localErr ?? state.fieldErrors?.[row.productId];
              const result = res?.ok ? res.result : null;
              return (
                <li key={row.productId} className="closing-row">
                  <div className="closing-main">
                    <div className="closing-head">
                      <label htmlFor={id} className="qty-name">
                        {row.name}
                      </label>
                      <span className="muted small">
                        並べた {displayed} → 売れた {result ? result.sold : "–"}
                      </span>
                    </div>
                    <div className="closing-input">
                      <span className="small muted">残り</span>
                      <input
                        id={id}
                        name={id}
                        className={err ? "input qty-input invalid" : "input qty-input"}
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={displayed === 0 ? "0" : ""}
                        value={draft.leftover[row.productId] ?? ""}
                        onChange={(e) => setDraft((d) => ({ ...d, leftover: { ...d.leftover, [row.productId]: digits(e.target.value) } }))}
                        aria-invalid={err ? true : undefined}
                      />
                    </div>
                  </div>
                  {result && (result.carryNext > 0 || result.wasteExpired > 0 || result.wasteOther > 0) && (
                    <div className="tags">
                      {groupByExpiry(result.lots, true).map((g) => (
                        <span key={`c${g.expiresOn}`} className="tag tag-info">
                          明日も販売 {g.qty}個（期限 {formatShortDate(g.expiresOn)}）
                        </span>
                      ))}
                      {groupByExpiry(result.lots, false).map((g) => (
                        <span key={`w${g.expiresOn}`} className="tag tag-warn">
                          廃棄 {g.qty}個（期限 {formatShortDate(g.expiresOn)} 切れ）
                        </span>
                      ))}
                      {result.wasteOther > 0 && <span className="tag">試食・割れなど {result.wasteOther}個</span>}
                    </div>
                  )}
                  {err && <p className="field-error">{err}</p>}
                  <input type="hidden" name={`waste_${row.productId}`} value={draft.waste[row.productId] ?? ""} />
                </li>
              );
            })}
          </ul>

          <div className="card total-card">
            <p className="muted small">今日の売上（見込み）</p>
            <p className="total-amount">{totals.sales.toLocaleString("ja-JP")}円</p>
            <p className="small">
              明日に回す数 {totals.carry}個・期限切れの廃棄 {totals.waste}個
            </p>
          </div>

          <button type="button" className="btn-text" onClick={() => dialogRef.current?.showModal()}>
            試食・割れなどで減った数を入れる（なくてもOK）{wasteTotal > 0 && `：${wasteTotal}個`}
          </button>

          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "保存しています…" : "今日の記録を確定する"}
          </button>
        </form>
      </main>

      <dialog ref={dialogRef} className="dialog">
        <h2 className="dialog-title">試食・割れなどで減った数</h2>
        <p className="muted small">売れた数から除きます。なければ空のままで大丈夫です。</p>
        <ul className="waste-list">
          {rows
            .filter((r) => displayedCount(r.lots) > 0)
            .map((r) => (
              <li key={r.productId} className="waste-row">
                <label htmlFor={`w_${r.productId}`}>{r.name}</label>
                <input
                  id={`w_${r.productId}`}
                  className="input qty-input"
                  inputMode="numeric"
                  autoComplete="off"
                  value={draft.waste[r.productId] ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, waste: { ...d.waste, [r.productId]: digits(e.target.value) } }))}
                />
              </li>
            ))}
        </ul>
        <div className="dialog-actions">
          <button type="button" className="btn-primary" onClick={() => dialogRef.current?.close()}>
            閉じる
          </button>
        </div>
      </dialog>
    </>
  );
}
