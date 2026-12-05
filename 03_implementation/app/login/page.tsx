// SCR-00 ログイン
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/policy";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "ログイン｜はなまる商店" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const nextPath = safeNextPath(next);

  // すでにログインしているときは、そのまま目的の画面へ
  if (await getCurrentUser()) redirect(nextPath);

  return (
    <main className="login">
      <div className="login-brand">
        <span className="login-mark" aria-hidden="true">
          は
        </span>
        <h1>はなまる商店</h1>
        <p className="muted">お店の在庫・注文・売上</p>
      </div>

      <LoginForm next={nextPath} />

      <p className="note login-note">
        パスワードを忘れたときは、店長（佐藤さん）に「利用者の管理」から新しいパスワードを作ってもらってください。
      </p>
    </main>
  );
}
