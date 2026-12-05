// ログインのきまり（画面設計書 SCR-00）。画面やデータベースから切り離し、テストできるようにしている。
import { z } from "zod";

/** 続けてまちがえられる回数（これに達したらロック） */
export const MAX_FAILED_ATTEMPTS = 5;
/** ロックする時間（分） */
export const LOCK_MINUTES = 10;
/** 「ログインしたままにする」の期間（日） */
export const PERSISTENT_SESSION_DAYS = 30;
/** 「ログインしたままにする」を選ばなかったときの、サーバー側の有効期限（時間）。ブラウザを閉じると Cookie も消える */
export const BROWSER_SESSION_HOURS = 12;

export const MESSAGES = {
  loginIdRequired: "ログインIDを入れてください",
  passwordRequired: "パスワードを入れてください",
  mismatch: "ログインIDかパスワードがちがいます。もう一度入れてください。",
  locked: "何度かまちがえたため、10分ほどお待ちください。",
  inactive: "このIDは今使えません。店長に確認してください。",
  network: "インターネットにつながっていません。電波のよい場所で、もう一度お試しください。",
} as const;

/** ログインID の形式：半角英数字 3〜20文字 */
export const LOGIN_ID_PATTERN = /^[A-Za-z0-9]{3,20}$/;

export const loginInputSchema = z.object({
  loginId: z.string().trim().min(1, MESSAGES.loginIdRequired),
  password: z.string().min(1, MESSAGES.passwordRequired),
  remember: z.boolean(),
});

export type LoginInput = z.infer<typeof loginInputSchema>;

/** 形式としてありえる ID とパスワードか（ありえないものは、照合せずに「ちがいます」と返す） */
export function isPlausibleCredential(loginId: string, password: string): boolean {
  return LOGIN_ID_PATTERN.test(loginId) && password.length >= 8 && password.length <= 64;
}

export function isLocked(lockedUntil: Date | null, now: Date): boolean {
  return lockedUntil !== null && lockedUntil.getTime() > now.getTime();
}

/** パスワードをまちがえたときの、次の失敗回数とロック解除の時刻 */
export function nextFailureState(failedCount: number, now: Date): { failedCount: number; lockedUntil: Date | null } {
  const count = failedCount + 1;
  if (count >= MAX_FAILED_ATTEMPTS) {
    return { failedCount: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) };
  }
  return { failedCount: count, lockedUntil: null };
}

export function sessionExpiry(persistent: boolean, now: Date): Date {
  const ms = persistent ? PERSISTENT_SESSION_DAYS * 24 * 3_600_000 : BROWSER_SESSION_HOURS * 3_600_000;
  return new Date(now.getTime() + ms);
}

/** ログイン後に移る先。サイトの中のパスだけを許す（外のサイトへ飛ばされないように） */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || next.startsWith("/login")) {
    return "/";
  }
  return next;
}
