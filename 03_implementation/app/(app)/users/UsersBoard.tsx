"use client";
// SCR-09 利用者の一覧・追加・変更（小窓）
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ROLE_LABELS, type RoleCode } from "@/lib/rules/users";
import { addUser, changeRole, resetPassword, setActive, type AddUserState } from "./actions";

type UserRow = { id: number; name: string; loginId: string; role: RoleCode; active: boolean };

function RoleTag({ role }: { role: RoleCode }) {
  return <span className={role === "MANAGER" ? "tag tag-warn" : "tag tag-info"}>{ROLE_LABELS[role]}</span>;
}

/** 一度だけ表示するパスワードの小窓 */
function PasswordDialog({ info, onClose }: { info: { title: string; name: string; loginId: string; password: string } | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (info) {
      setCopied(false);
      ref.current?.showModal();
    }
  }, [info]);
  if (!info) return null;
  return (
    <dialog ref={ref} className="dialog" onClose={onClose}>
      <h2 className="dialog-title">{info.title}</h2>
      <p>
        {info.name}さん（ID：{info.loginId}）のパスワードは
      </p>
      <p className="password-box">{info.password}</p>
      <p className="alert small">この画面を閉じると二度と表示されないので、本人に伝えてください。</p>
      <div className="dialog-actions">
        <button
          type="button"
          className="btn-secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(info.password);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "コピーしました" : "コピーする"}
        </button>
        <button type="button" className="btn-primary" onClick={() => ref.current?.close()}>
          伝えたので閉じる
        </button>
      </div>
    </dialog>
  );
}

export function UsersBoard({ users, meId }: { users: UserRow[]; meId: number }) {
  const router = useRouter();
  const [state, action, adding] = useActionState<AddUserState, FormData>(addUser, {});
  const [pw, setPw] = useState<{ title: string; name: string; loginId: string; password: string } | null>(null);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [message, setMessage] = useState<{ text: string; tone: "ok" | "error" } | null>(null);
  const [busy, startTransition] = useTransition();
  const editRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [role, setRole] = useState<RoleCode>("STAFF");

  // 追加できたら、パスワードの小窓を出して入力欄を空にする
  useEffect(() => {
    if (state.created) {
      setPw({ title: `${state.created.name}さんを追加しました`, ...state.created });
      formRef.current?.reset();
      setRole("STAFF");
    }
  }, [state.created]);

  function openEdit(u: UserRow) {
    setEditing(u);
    setMessage(null);
    editRef.current?.showModal();
  }

  function run(fn: () => Promise<{ ok: true; password?: string } | { ok: false; message: string }>, okText: string, after?: (password?: string) => void) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        editRef.current?.close();
        setMessage({ text: okText, tone: "ok" });
        after?.(res.password);
      } else {
        setMessage({ text: res.message, tone: "error" });
      }
      router.refresh();
    });
  }

  return (
    <>
      {message && !editRef.current?.open && (
        <p className={message.tone === "ok" ? "flash" : "alert"} role={message.tone === "ok" ? "status" : "alert"}>
          {message.text}
        </p>
      )}

      <ul className="user-list">
        {users.map((u) => (
          <li key={u.id} className={u.active ? "user-row" : "user-row user-stopped"}>
            <div className="user-info">
              <span className="qty-name">
                {u.name}
                {u.id === meId && <span className="muted small">（あなた）</span>}
                {!u.active && <span className="tag tag-gray tag-inline">停止中</span>}
              </span>
              <span className="muted small">ID：{u.loginId}</span>
            </div>
            <RoleTag role={u.role} />
            <button type="button" className="btn-secondary btn-small" onClick={() => openEdit(u)}>
              変更
            </button>
          </li>
        ))}
      </ul>

      <section className="card stack">
        <h2 className="section-title">利用者を追加</h2>
        {state.error && (
          <p className="alert" role="alert">
            {state.error}
          </p>
        )}
        <form ref={formRef} action={action} className="stack">
          <div className="field">
            <label htmlFor="new-name">名前</label>
            <input id="new-name" name="name" className={state.fieldErrors?.name ? "input invalid" : "input"} maxLength={20} autoComplete="off" placeholder="例：山田 花子" />
            {state.fieldErrors?.name && <p className="field-error">{state.fieldErrors.name}</p>}
          </div>
          <div className="field">
            <label htmlFor="new-loginId">ログインID（半角の英字と数字、3〜20文字）</label>
            <input
              id="new-loginId"
              name="loginId"
              className={state.fieldErrors?.loginId ? "input invalid" : "input"}
              maxLength={20}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="例：yamada"
            />
            {state.fieldErrors?.loginId && <p className="field-error">{state.fieldErrors.loginId}</p>}
          </div>
          <fieldset className="fieldset">
            <legend className="field-label">役割</legend>
            <div className="chips">
              {(["STAFF", "MANAGER"] as const).map((r) => (
                <label key={r} className={role === r ? "chip active" : "chip"}>
                  <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="visually-hidden" />
                  {ROLE_LABELS[r]}
                </label>
              ))}
            </div>
            <p className="muted small">
              {role === "STAFF"
                ? "スタッフ：製造数・注文・閉店後の残数の入力ができます。売上・商品の登録・利用者の管理はできません。"
                : "店長：すべての操作と、利用者の管理ができます。"}
            </p>
          </fieldset>
          <button type="submit" className="btn-primary" disabled={adding}>
            {adding ? "追加しています…" : "追加して、はじめのパスワードを作る"}
          </button>
        </form>
      </section>

      <dialog ref={editRef} className="dialog" onClose={() => setEditing(null)}>
        {editing && (
          <>
            <h2 className="dialog-title">{editing.name}さん</h2>
            <p className="muted small">ID：{editing.loginId}</p>
            {message?.tone === "error" && (
              <p className="alert" role="alert">
                {message.text}
              </p>
            )}
            {editing.active && (
              <div className="stack-sm">
                <p className="field-label">役割</p>
                <div className="chips">
                  {(["STAFF", "MANAGER"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={editing.role === r ? "chip active" : "chip"}
                      aria-pressed={editing.role === r}
                      disabled={busy || editing.role === r}
                      onClick={() => run(() => changeRole(editing.id, r), `${editing.name}さんの役割を「${ROLE_LABELS[r]}」にしました。`)}
                    >
                      {ROLE_LABELS[r]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={busy}
                  onClick={() =>
                    run(() => resetPassword(editing.id), `${editing.name}さんのパスワードを作り直しました。`, (password) => {
                      if (password) setPw({ title: "パスワードを作り直しました", name: editing.name, loginId: editing.loginId, password });
                    })
                  }
                >
                  パスワードを作り直す
                </button>
                {editing.id === meId && <p className="muted small">自分のパスワードを作り直すと、ログインし直しになります。</p>}
              </div>
            )}
            <div className="stack-sm dialog-section">
              {editing.active ? (
                <button
                  type="button"
                  className="btn-text btn-danger-text"
                  disabled={busy || editing.id === meId}
                  onClick={() => run(() => setActive(editing.id, false), `${editing.name}さんを利用停止にしました。`)}
                >
                  利用停止にする
                </button>
              ) : (
                <button type="button" className="btn-secondary" disabled={busy} onClick={() => run(() => setActive(editing.id, true), `${editing.name}さんの利用を再開しました。`)}>
                  利用を再開する
                </button>
              )}
              {editing.id === meId && <p className="muted small">自分自身は利用停止にできません。</p>}
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn-secondary" onClick={() => editRef.current?.close()}>
                閉じる
              </button>
            </div>
          </>
        )}
      </dialog>

      <PasswordDialog info={pw} onClose={() => setPw(null)} />
    </>
  );
}
