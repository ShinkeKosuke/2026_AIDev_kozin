"use client";
// ログイン画面の入力欄（画面設計書 SCR-00）
import { useActionState } from "react";
import { login, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});
  const idError = state.fieldErrors?.loginId;
  const pwError = state.fieldErrors?.password;

  return (
    <form action={formAction} className="stack" noValidate>
      <input type="hidden" name="next" value={next} />

      {state.formError && (
        <p className="alert" role="alert">
          {state.formError}
        </p>
      )}

      <div className="field">
        <label htmlFor="loginId">ログインID</label>
        <input
          id="loginId"
          name="loginId"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          inputMode="text"
          defaultValue={state.loginId ?? ""}
          aria-invalid={idError ? true : undefined}
          aria-describedby={idError ? "loginId-error" : undefined}
          className={idError ? "input invalid" : "input"}
        />
        {idError && (
          <p id="loginId-error" className="field-error">
            {idError}
          </p>
        )}
      </div>

      <div className="field">
        <label htmlFor="password">パスワード</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={pwError ? true : undefined}
          aria-describedby={pwError ? "password-error" : undefined}
          className={pwError ? "input invalid" : "input"}
        />
        {pwError && (
          <p id="password-error" className="field-error">
            {pwError}
          </p>
        )}
      </div>

      <label className="check">
        <input type="checkbox" name="remember" defaultChecked />
        このスマホではログインしたままにする
      </label>

      <button type="submit" className="btn-primary" disabled={pending}>
        {pending ? "確認しています…" : "ログイン"}
      </button>
    </form>
  );
}
