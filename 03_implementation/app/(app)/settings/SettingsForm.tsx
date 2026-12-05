"use client";
// SCR-11 お店の設定の入力
import { useActionState, useState } from "react";
import { WEEKDAYS } from "@/lib/date";
import { LOW_STOCK_MAX, SETTING_MESSAGES } from "@/lib/rules/settings";
import { saveSettings, type SettingsState } from "./actions";

export function SettingsForm({ initial }: { initial: { lowStockThreshold: number; closedWeekdays: number[] } }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, {});
  const [closed, setClosed] = useState<number[]>(initial.closedWeekdays);
  const [lowStock, setLowStock] = useState(String(initial.lowStockThreshold));
  const toggle = (d: number) => setClosed((c) => (c.includes(d) ? c.filter((x) => x !== d) : [...c, d].sort((a, b) => a - b)));
  const allClosed = closed.length >= 7;

  return (
    <form action={action} className="stack">
      {state.saved && (
        <p className="flash" role="status" key={state.saved.nonce}>
          設定を保存しました。
        </p>
      )}
      {state.saved?.warning && (
        <p className="alert" role="alert">
          {state.saved.warning}
        </p>
      )}
      {state.error && (
        <p className="alert" role="alert">
          {state.error}
        </p>
      )}

      <section className="card stack">
        <fieldset className="fieldset">
          <legend className="section-title">定休日</legend>
          <div className="chips">
            {WEEKDAYS.map((label, d) => (
              <label key={d} className={closed.includes(d) ? "chip active" : "chip"}>
                <input type="checkbox" name="closedWeekdays" value={d} checked={closed.includes(d)} onChange={() => toggle(d)} className="visually-hidden" />
                {label}
              </label>
            ))}
          </div>
          <p className="muted small">
            {closed.length === 0 ? "定休日なし（毎日営業）" : `毎週 ${closed.map((d) => WEEKDAYS[d]).join("・")}曜日 がお休み`}
          </p>
          <p className="muted small">「前の営業日」の計算（朝の製造数・ホームの昨日の売上）と、注文の受け取り日の選択に使います。</p>
          {(state.fieldErrors?.closedWeekdays || allClosed) && <p className="field-error">{state.fieldErrors?.closedWeekdays ?? SETTING_MESSAGES.closedAll}</p>}
        </fieldset>
      </section>

      <section className="card stack">
        <div className="field">
          <label htmlFor="lowStock" className="section-title">
            在庫のお知らせ
          </label>
          <div className="inline-input">
            <input
              id="lowStock"
              name="lowStock"
              type="number"
              inputMode="numeric"
              min={0}
              max={LOW_STOCK_MAX}
              value={lowStock}
              onChange={(e) => setLowStock(e.target.value)}
              className={state.fieldErrors?.lowStock ? "input input-short invalid" : "input input-short"}
            />
            <span>個以下になったら、ホームでお知らせする</span>
          </div>
          {state.fieldErrors?.lowStock && <p className="field-error">{state.fieldErrors.lowStock}</p>}
          <p className="muted small">全商品で共通の数です。0 にすると、在庫が0の商品だけお知らせします。</p>
        </div>
      </section>

      <button type="submit" className="btn-primary" disabled={pending || allClosed}>
        {pending ? "保存しています…" : "設定を保存する"}
      </button>
    </form>
  );
}
