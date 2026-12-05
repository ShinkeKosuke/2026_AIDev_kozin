// ログイン状態（セッション）の作成・確認・削除。
// ブラウザには HttpOnly の Cookie でランダムなトークンだけを渡し、データベースにはそのハッシュを保存する。
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { PERSISTENT_SESSION_DAYS, sessionExpiry } from "@/lib/auth/policy";

export const SESSION_COOKIE = "hanamaru_session";

export type Role = "MANAGER" | "STAFF";

export type CurrentUser = {
  id: number;
  name: string;
  loginId: string;
  role: Role;
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** ログイン成功時に呼ぶ（Server Action の中だけで使える） */
export async function createSession(userId: number, persistent: boolean): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await prisma.session.create({
    data: { id: hashToken(token), userId, persistent, expiresAt: sessionExpiry(persistent, now) },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    // 「ログインしたままにする」のときだけ期限を付ける。付けないとブラウザを閉じたときに消える
    ...(persistent ? { maxAge: PERSISTENT_SESSION_DAYS * 24 * 60 * 60 } : {}),
  });
}

/** 今ログインしている利用者。ログインしていなければ null */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { id: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt.getTime() <= Date.now() || !session.user.active) {
    return null;
  }
  const { id, name, loginId, role } = session.user;
  return { id, name, loginId, role };
}

/** ログインが必要な画面で呼ぶ。ログインしていなければログイン画面へ移る */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** 店長だけの画面で呼ぶ。スタッフが開いたときはホームへ戻す（画面設計書 一覧「役割ごとに使える画面」） */
export async function requireManager(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "MANAGER") redirect("/?denied=1");
  return user;
}

/** ログアウト（Server Action の中だけで使える） */
export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { id: hashToken(token) } });
  }
  store.delete(SESSION_COOKIE);
}
