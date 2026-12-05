"use client";
// SCR-08 下書きを頼む・直す・コピーする。Instagram への自動投稿はしない
import { useRef, useState, useTransition } from "react";
import { MEMO_MAX, POST_MAX } from "@/lib/rules/instagram";
import { generateDraft } from "./actions";

export function InstagramForm({ productId, hasKey }: { productId: number; hasKey: boolean }) {
  const [memo, setMemo] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirmRef = useRef<HTMLDialogElement>(null);
  const tooLong = text.length > POST_MAX;

  function request() {
    setError(null);
    setNotice(null);
    start(async () => {
      const r = await generateDraft(productId, memo);
      if (r.ok) setText(r.text);
      else setError(r.message);
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("文をコピーしました。Instagram アプリに貼り付けてください。");
    } catch {
      setNotice("コピーできませんでした。文を長押しして選び、コピーしてください。");
    }
  }

  return (
    <main className="app-main">
      {!hasKey && (
        <p className="alert" role="alert">
          AI の設定（API キー）がまだです。.env の ANTHROPIC_API_KEY を入れてから、アプリを起動し直してください。
        </p>
      )}
      <div className="field">
        <label htmlFor="memo">
          ひとことメモ<span className="muted small">（なくてもOK）</span>
        </label>
        <input
          id="memo"
          className={memo.length > MEMO_MAX ? "input invalid" : "input"}
          value={memo}
          maxLength={MEMO_MAX}
          placeholder="例：今週から秋限定の味です"
          onChange={(e) => setMemo(e.target.value)}
        />
        <p className="muted small">
          {memo.length}／{MEMO_MAX}文字
        </p>
      </div>

      {!text && (
        <button type="button" className="btn-primary" disabled={pending || !hasKey} onClick={request}>
          {pending ? "下書きを作っています…" : "下書きをつくる"}
        </button>
      )}

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      <p className="note">
        AI の下書きです。読んで、直してから使ってください。原材料・アレルゲン・賞味期限は、商品の登録データをそのまま入れています（AI は作っていません）。
      </p>

      {text && (
        <>
          <div className="field">
            <label htmlFor="post">投稿文（直せます）</label>
            <textarea id="post" className={tooLong ? "input textarea invalid" : "input textarea"} rows={14} value={text} onChange={(e) => setText(e.target.value)} />
            <p className={tooLong ? "field-error" : "muted small"}>
              {tooLong ? `${POST_MAX.toLocaleString("ja-JP")}文字までにしてください` : `${text.length.toLocaleString("ja-JP")}／${POST_MAX.toLocaleString("ja-JP")}文字`}
            </p>
          </div>
          <div className="button-row">
            <button type="button" className="btn-secondary grow" disabled={pending} onClick={() => confirmRef.current?.showModal()}>
              {pending ? "作っています…" : "作り直す"}
            </button>
            <button type="button" className="btn-primary grow" disabled={tooLong} onClick={copy}>
              文をコピーする
            </button>
          </div>
          {notice && (
            <p className="flash" role="status">
              {notice}
            </p>
          )}
          <p className="muted small">コピーした文を Instagram アプリに貼り付けて、写真を選んで投稿してください。</p>
        </>
      )}

      <dialog ref={confirmRef} className="dialog">
        <p>今の文は消えますが、作り直しますか？</p>
        <div className="dialog-actions">
          <button type="button" className="btn-secondary" onClick={() => confirmRef.current?.close()}>
            やめる
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              confirmRef.current?.close();
              request();
            }}
          >
            作り直す
          </button>
        </div>
      </dialog>
    </main>
  );
}
