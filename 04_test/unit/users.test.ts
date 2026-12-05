// 利用者の管理のきまりのテスト（画面設計書 SCR-09）
import { describe, expect, it } from "vitest";
import { USER_MESSAGES, checkDeactivate, checkRoleChange, validateNewUser } from "@/lib/rules/users";

describe("利用者の追加", () => {
  it("名前 1〜20文字、ログインID は半角英数字 3〜20文字。役割の初期値はスタッフ", () => {
    expect(validateNewUser({ name: " 山田 花子 ", loginId: "yamada", role: "" })).toEqual({ ok: true, value: { name: "山田 花子", loginId: "yamada", role: "STAFF" } });
    expect(validateNewUser({ name: "店長2", loginId: "boss2", role: "MANAGER" })).toMatchObject({ ok: true, value: { role: "MANAGER" } });
  });
  it("まちがいは欄ごとに返す", () => {
    const r = validateNewUser({ name: "", loginId: "やまだ", role: "STAFF" });
    expect(r).toEqual({ ok: false, errors: { name: USER_MESSAGES.name, loginId: USER_MESSAGES.loginId } });
    expect(validateNewUser({ name: "a", loginId: "ab", role: "STAFF" }).ok).toBe(false);
  });
});

describe("店長は最低1人", () => {
  const users = [
    { id: 1, role: "MANAGER" as const, active: true },
    { id: 2, role: "STAFF" as const, active: true },
    { id: 3, role: "MANAGER" as const, active: false },
  ];
  it("利用中の最後の店長をスタッフにはできない", () => {
    expect(checkRoleChange(users, 1, "STAFF")).toBe(USER_MESSAGES.lastManager);
    expect(checkRoleChange(users, 2, "MANAGER")).toBeNull();
  });
  it("店長が2人いれば、1人をスタッフにできる", () => {
    const two = [...users, { id: 4, role: "MANAGER" as const, active: true }];
    expect(checkRoleChange(two, 1, "STAFF")).toBeNull();
  });
  it("自分自身・最後の店長は利用停止にできない", () => {
    expect(checkDeactivate(users, 2, 2)).toBe(USER_MESSAGES.self);
    expect(checkDeactivate(users, 1, 4)).toBe(USER_MESSAGES.lastManager);
    expect(checkDeactivate(users, 2, 1)).toBeNull();
  });
});
