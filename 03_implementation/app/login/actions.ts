"use server";
// ログイン（画面設計書 SCR-00）
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { burnPasswordCheck, verifyPassword } from "@/lib/auth/password";
import {
  MESSAGES,
  isLocked,
  isPlausibleCredential,
  loginInputSchema,
  nextFailureState,
  safeNextPath,
} from "@/lib/auth/policy";
import { createSession, destroySession } from "@/lib/auth/session";

export type LoginState = {
  /** 画面の上に出すお知らせ（ID・パスワードのちがい、ロック、利用停止） */
  formError?: string;
  /** 欄ごとのエラー */
  fieldErrors?: { loginId?: string; password?: string };
  /** 入力し直さなくてよいように、ログインID を返す */
  loginId?: string;
};

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginInputSchema.safeParse({
    loginId: String(formData.get("loginId") ?? ""),
    password: String(formData.get("password") ?? ""),
    remember: formData.get("remember") === "on",
  });
  const typedId = String(formData.get("loginId") ?? "").trim();

  if (!parsed.success) {
    const fieldErrors: NonNullable<LoginState["fieldErrors"]> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if ((key === "loginId" || key === "password") && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { fieldErrors, loginId: typedId };
  }
  const { loginId, password, remember } = parsed.data;

  if (!isPlausibleCredential(loginId, password)) {
    await burnPasswordCheck(password);
    return { formError: MESSAGES.mismatch, loginId };
  }

  const user = await prisma.user.findUnique({ where: { loginId } });
  if (!user) {
    await burnPasswordCheck(password);
    return { formError: MESSAGES.mismatch, loginId };
  }

  const now = new Date();
  if (isLocked(user.lockedUntil, now)) {
    return { formError: MESSAGES.locked, loginId };
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    const next = nextFailureState(user.failedCount, now);
    await prisma.user.update({ where: { id: user.id }, data: next });
    return { formError: next.lockedUntil ? MESSAGES.locked : MESSAGES.mismatch, loginId };
  }

  // パスワードが合っていても、利用停止中ならログインさせない（ID の有無を明かさないよう、照合のあとで判断する）
  if (!user.active) {
    return { formError: MESSAGES.inactive, loginId };
  }

  await prisma.user.update({ where: { id: user.id }, data: { failedCount: 0, lockedUntil: null } });
  await createSession(user.id, remember);
  redirect(safeNextPath(String(formData.get("next") ?? "")));
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/login");
}
