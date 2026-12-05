"use client";
// SCR-07 Excel から取り込む（小窓）。ファイルを選ぶ → 内容を確認 → 登録
import { useActionState, useRef, useState, useTransition } from "react";
import { allergenLabels } from "@/lib/allergens";
import { confirmImport, previewImport, type ImportPreview } from "./actions";

export function ImportDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [preview, action, reading] = useActionState<ImportPreview, FormData>(previewImport, {});
  const [overwrite, setOverwrite] = useState(false);
  const [saving, startSaving] = useTransition();
  const [saveError, setSaveError] = useState<string | null>(null);

  const rows = preview.rows ?? [];
  const dupCount = rows.filter((r) => r.exists).length;
  const willImport = rows.filter((r) => !r.exists || overwrite).length;

  function onConfirm() {
    setSaveError(null);
    startSaving(async () => {
      const res = await confirmImport(JSON.stringify(rows.map((r) => r.value)), overwrite);
      if (res && !res.ok) setSaveError(res.message);
    });
  }

  return (
    <>
      <button type="button" className="btn-secondary" onClick={() => dialogRef.current?.showModal()}>
        Excel から取り込む
      </button>
      <dialog ref={dialogRef} className="dialog dialog-wide">
        <h2 className="dialog-title">Excel から取り込む</h2>
        <p className="small">
          1行目に見出しがある .xlsx ファイルを選んでください。
          <a href="/products/template" download>
            ひな形（今の商品入り）をダウンロード
          </a>
        </p>
        <form action={action} className="stack-sm">
          <input type="file" name="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="file-input" required />
          <button type="submit" className="btn-secondary" disabled={reading}>
            {reading ? "読み込んでいます…" : "読み込んで確認する"}
          </button>
        </form>

        {preview.error && (
          <p className="alert" role="alert">
            {preview.error}
          </p>
        )}
        {preview.errors && preview.errors.length > 0 && (
          <div className="alert" role="alert">
            <p>読み込めない行がありました（{preview.errors.map((e) => `${e.row}行目`).join("、")}）。内容を確認してください。</p>
            <ul className="small">
              {preview.errors.map((e) => (
                <li key={e.row}>
                  {e.row}行目：{e.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {rows.length > 0 && (
          <div className="stack-sm">
            <p className="section-title">取り込む内容（{rows.length}件）</p>
            <ul className="import-list">
              {rows.map((r) => (
                <li key={r.row} className="import-row">
                  <span className="qty-name">
                    {r.value.name}
                    {r.exists && <span className="tag tag-warn tag-inline">同じ名前あり</span>}
                  </span>
                  <span className="small muted">
                    ¥{Number(r.value.price).toLocaleString("ja-JP")}・製造から{r.value.shelfLifeDays}日・{r.value.content}
                  </span>
                  <span className="small muted">
                    アレルゲン：{[...allergenLabels(r.value.allergens), ...(r.value.allergenOther ? [r.value.allergenOther] : [])].join("、") || "なし"}
                  </span>
                </li>
              ))}
            </ul>
            {dupCount > 0 && (
              <label className="check">
                <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
                同じ名前の商品（{dupCount}件）は上書きする
              </label>
            )}
            {saveError && (
              <p className="alert" role="alert">
                {saveError}
              </p>
            )}
            <button type="button" className="btn-primary" disabled={saving || willImport === 0} onClick={onConfirm}>
              {saving ? "登録しています…" : `${willImport}件を登録する`}
            </button>
          </div>
        )}

        <div className="dialog-actions">
          <button type="button" className="btn-secondary" onClick={() => dialogRef.current?.close()}>
            閉じる
          </button>
        </div>
      </dialog>
    </>
  );
}
