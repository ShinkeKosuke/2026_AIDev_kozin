"use client";
// SCR-02 今日の製造数：入力フォーム
import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { MAX_PRODUCTION_QTY } from "@/lib/rules/production";
import { confirmProduction, type ProductionState } from "./actions";

export type ProductionRow = {
  productId: number;
  name: string;
  prevSold: number;
  reserved: number;
  initial: number;
};

type Props = {
  dateLabel: string;
  rows: ProductionRow[];
  alreadyConfirmed: boolean;
  readOnly: boolean;
};

export function ProductionForm({ dateLabel, rows, alreadyConfirmed, readOnly }: Props) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ProductionState, FormData>(confirmProduction, {});
  const [values, setValues] = useState<Record<number, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.productId, String(r.initial)])),
  );
  const dialogRef = useRef<HTMLDialogElement>(null);

  const dirty = rows.some((r) => values[r.productId] !== String(r.initial));
  const reservedRows = rows.filter((r) => r.reserved > 0);

  function step(id: number, diff: number) {
    setValues((v) => {
      const n = Number(v[id]);
      const base = Number.isFinite(n) ? n : 0;
      return { ...v, [id]: String(Math.min(MAX_PRODUCTION_QTY, Math.max(0, base + diff))) };
    });
  }

  function onBack() {
    if (dirty && !readOnly) dialogRef.current?.showModal();
    else router.push("/");
  }

  return (
    <>
      <AppHeader
        title="今日の製造数"
        sub={`${dateLabel}・確定すると在庫に足されます`}
        backSlot={
          <button type="button" className="back-link" onClick={onBack}>
            ‹ もどる
          </button>
        }
      />
      <main className="app-main">
        {readOnly ? (
          <p className="alert" role="alert">
            今日の記録は確定済みのため、直せません。
          </p>
        ) : (
          <p className="note">
            昨日の売上数を入れてあります。そのままでよければ「確定」を押すだけです。
            {alreadyConfirmed && "（確定済みの数を表示しています。直して、もう一度確定できます）"}
          </p>
        )}
        {reservedRows.length > 0 && (
          <p className="note note-info">
            今日お渡しの取り置きを足しています：{reservedRows.map((r) => `${r.name} ＋${r.reserved}`).join("、")}
          </p>
        )}
        {state.error && (
          <p className="alert" role="alert">
            {state.error}
          </p>
        )}

        <form action={action} className="stack">
          <ul className="qty-list">
            {rows.map((r) => {
              const err = state.fieldErrors?.[r.productId];
              const id = `qty_${r.productId}`;
              return (
                <li key={r.productId} className="qty-row">
                  <div className="qty-info">
                    <label htmlFor={id} className="qty-name">
                      {r.name}
                    </label>
                    <span className="muted small">
                      昨日 {r.prevSold}
                      {r.reserved > 0 && `（＋取り置き ${r.reserved}）`}
                    </span>
                    {err && <span className="field-error">{err}</span>}
                  </div>
                  <div className="stepper">
                    <button type="button" aria-label={`${r.name}を1つ減らす`} onClick={() => step(r.productId, -1)} disabled={readOnly}>
                      −
                    </button>
                    <input
                      id={id}
                      name={id}
                      className={err ? "input qty-input invalid" : "input qty-input"}
                      inputMode="numeric"
                      autoComplete="off"
                      value={values[r.productId]}
                      onChange={(e) => setValues((v) => ({ ...v, [r.productId]: e.target.value.replace(/[^0-9]/g, "").slice(0, 3) }))}
                      readOnly={readOnly}
                      aria-invalid={err ? true : undefined}
                    />
                    <button type="button" aria-label={`${r.name}を1つ増やす`} onClick={() => step(r.productId, 1)} disabled={readOnly}>
                      ＋
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {!readOnly && (
            <button type="submit" className="btn-primary" disabled={pending}>
              {pending ? "保存しています…" : "この数で確定する"}
            </button>
          )}
        </form>
      </main>

      <dialog ref={dialogRef} className="dialog">
        <p>入れた数が消えますが、もどりますか？</p>
        <div className="dialog-actions">
          <button type="button" className="btn-secondary" onClick={() => dialogRef.current?.close()}>
            このまま入力する
          </button>
          <button type="button" className="btn-primary" onClick={() => router.push("/")}>
            もどる
          </button>
        </div>
      </dialog>
    </>
  );
}
