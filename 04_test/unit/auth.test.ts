// ログインのきまり（画面設計書 SCR-00）のテスト
import { describe, expect, it } from "vitest";
import { generateInitialPassword, hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  LOCK_MINUTES,
  MAX_FAILED_ATTEMPTS,
  isLocked,
  isPlausibleCredential,
  loginInputSchema,
  nextFailureState,
  safeNextPath,
  sessionExpiry,
} from "@/lib/auth/policy";

describe("パスワードのハッシュ化", () => {
  it("同じパスワードなら照合できる", async () => {
    const hash = await hashPassword("tencho-pass-1234");
    expect(hash).not.toContain("tencho-pass-1234");
    expect(await verifyPassword("tencho-pass-1234", hash)).toBe(true);
  });

  it("ちがうパスワードは照合できない", async () => {
    const hash = await hashPassword("tencho-pass-1234");
    expect(await verifyPassword("tencho-pass-1235", hash)).toBe(false);
  });

  it("同じパスワードでも毎回ちがうハッシュになる（ソルト）", async () => {
    expect(await hashPassword("same-password")).not.toBe(await hashPassword("same-password"));
  });

  it("形式のおかしい保存値は照合できない", async () => {
    expect(await verifyPassword("x", "not-a-hash")).toBe(false);
  });

  it("はじめのパスワードは12文字で、まぎらわしい文字を含まない", () => {
    const pw = generateInitialPassword();
    expect(pw).toHaveLength(12);
    expect(pw).not.toMatch(/[0O1lI]/);
  });
});

describe("入力チェック", () => {
  it("ログインIDが空なら、そのメッセージを出す", () => {
    const r = loginInputSchema.safeParse({ loginId: "  ", password: "x", remember: true });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toBe("ログインIDを入れてください");
  });

  it("パスワードが空なら、そのメッセージを出す", () => {
    const r = loginInputSchema.safeParse({ loginId: "sato", password: "", remember: false });
    expect(r.error?.issues[0].message).toBe("パスワードを入れてください");
  });

  it("ログインIDは半角英数字3〜20文字、パスワードは8〜64文字", () => {
    expect(isPlausibleCredential("sato", "12345678")).toBe(true);
    expect(isPlausibleCredential("sa", "12345678")).toBe(false);
    expect(isPlausibleCredential("さとう", "12345678")).toBe(false);
    expect(isPlausibleCredential("sato", "1234567")).toBe(false);
    expect(isPlausibleCredential("sato", "a".repeat(65))).toBe(false);
  });
});

describe("5回まちがえたら10分ロック", () => {
  const now = new Date("2026-12-05T09:00:00+09:00");

  it("4回目までは回数を数えるだけ", () => {
    expect(nextFailureState(0, now)).toEqual({ failedCount: 1, lockedUntil: null });
    expect(nextFailureState(MAX_FAILED_ATTEMPTS - 2, now)).toEqual({ failedCount: 4, lockedUntil: null });
  });

  it("5回目でロックし、回数は0に戻す", () => {
    const r = nextFailureState(MAX_FAILED_ATTEMPTS - 1, now);
    expect(r.failedCount).toBe(0);
    expect(r.lockedUntil?.getTime()).toBe(now.getTime() + LOCK_MINUTES * 60_000);
  });

  it("ロック中かどうか（解除の時刻ちょうどでは解除済み）", () => {
    const until = new Date(now.getTime() + 60_000);
    expect(isLocked(until, now)).toBe(true);
    expect(isLocked(until, until)).toBe(false);
    expect(isLocked(null, now)).toBe(false);
  });
});

describe("ログイン状態の期限", () => {
  const now = new Date("2026-12-05T09:00:00+09:00");
  it("ログインしたままにする：30日", () => {
    expect(sessionExpiry(true, now).getTime() - now.getTime()).toBe(30 * 24 * 3_600_000);
  });
  it("しない：12時間（ブラウザを閉じると Cookie も消える）", () => {
    expect(sessionExpiry(false, now).getTime() - now.getTime()).toBe(12 * 3_600_000);
  });
});

describe("ログイン後に移る先", () => {
  it("サイトの中のパスはそのまま", () => {
    expect(safeNextPath("/orders")).toBe("/orders");
  });
  it("外のサイトやおかしな値はホームにする", () => {
    for (const v of [undefined, null, "", "https://example.com", "//example.com", "/\\example.com", "/login"]) {
      expect(safeNextPath(v)).toBe("/");
    }
  });
});
