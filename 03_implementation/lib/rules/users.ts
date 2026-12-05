// 利用者の管理のきまり（画面設計書 SCR-09、CLAUDE.md 4-3 F）
import { LOGIN_ID_PATTERN } from "@/lib/auth/policy";

export type RoleCode = "MANAGER" | "STAFF";

export const ROLE_LABELS: Record<RoleCode, string> = { MANAGER: "店長", STAFF: "スタッフ" };

export const USER_MESSAGES = {
  name: "名前を入れてください",
  loginId: "ログインIDは半角の英字と数字で3〜20文字にしてください",
  loginIdDup: "このログインIDはもう使われています",
  lastManager: "店長が1人もいなくなるため、変更できません。",
  self: "自分自身は利用停止にできません。",
};

export type NewUserInput = { name: string; loginId: string; role: RoleCode };

export function validateNewUser(raw: { name: string; loginId: string; role: string }):
  | { ok: true; value: NewUserInput }
  | { ok: false; errors: Partial<Record<"name" | "loginId", string>> } {
  const name = raw.name.trim();
  const loginId = raw.loginId.trim();
  const errors: Partial<Record<"name" | "loginId", string>> = {};
  if (name.length < 1 || name.length > 20) errors.name = USER_MESSAGES.name;
  if (!LOGIN_ID_PATTERN.test(loginId)) errors.loginId = USER_MESSAGES.loginId;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { name, loginId, role: raw.role === "MANAGER" ? "MANAGER" : "STAFF" } };
}

type UserState = { id: number; role: RoleCode; active: boolean };

/** 利用中の店長の人数 */
function activeManagers(users: readonly UserState[]): number {
  return users.filter((u) => u.role === "MANAGER" && u.active).length;
}

/** 役割を変えてよいか（利用中の店長が0人にならないこと） */
export function checkRoleChange(users: readonly UserState[], targetId: number, role: RoleCode): string | null {
  const t = users.find((u) => u.id === targetId);
  if (!t) return "利用者が見つかりませんでした。";
  if (t.role === "MANAGER" && role === "STAFF" && t.active && activeManagers(users) <= 1) return USER_MESSAGES.lastManager;
  return null;
}

/** 利用停止にしてよいか（自分自身はだめ・最後の店長はだめ） */
export function checkDeactivate(users: readonly UserState[], targetId: number, selfId: number): string | null {
  const t = users.find((u) => u.id === targetId);
  if (!t) return "利用者が見つかりませんでした。";
  if (targetId === selfId) return USER_MESSAGES.self;
  if (t.role === "MANAGER" && t.active && activeManagers(users) <= 1) return USER_MESSAGES.lastManager;
  return null;
}
