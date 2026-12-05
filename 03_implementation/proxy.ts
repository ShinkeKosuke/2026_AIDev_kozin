// ログインしていない人を、開こうとした画面を覚えたままログイン画面へ移す（画面設計書 SCR-00 処理5）。
// ここでは Cookie があるかだけを見る簡易チェック。本当の確認（有効期限・利用停止・役割）は各画面のサーバー側で行う。
import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "hanamaru_session";

export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const url = request.nextUrl.clone();
  const next = request.nextUrl.pathname + request.nextUrl.search;
  url.pathname = "/login";
  url.search = next && next !== "/" ? `?next=${encodeURIComponent(next)}` : "";
  return NextResponse.redirect(url);
}

export const config = {
  // ログイン画面・Next.js の内部ファイル・写真・アイコンは対象外
  matcher: ["/((?!login|_next/|uploads/|favicon.ico).*)"],
};
