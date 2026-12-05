"use server";
// SCR-09 利用者の管理（店長だけ）
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth/session";
import { generateInitialPassword, hashPassword } from "@/lib/auth/password";
import { USER_MESSAGES, checkDeactivate, checkRoleChange, validateNewUser, type RoleCode } from "@/lib/rules/users";

export type AddUserState = {
  error?: string;
  fieldErrors?: Partial<Record<"name" | "loginId", string>>;
  /** 追加できたとき：一度だけ表示するはじめのパスワード */
  created?: { name: string; loginId: string; password: string; nonce: number };
};

export async function addUser(_prev: AddUserState, formData: FormData): Promise<AddUserState> {
  await requireManager();
  const v = validateNewUser({
    name: String(formData.get("name") ?? ""),
    loginId: String(formData.get("loginId") ?? ""),
    role: String(formData.get("role") ?? "STAFF"),
  });
  if (!v.ok) return { error: "入力を確かめてください。", fieldErrors: v.errors };
  if (await prisma.user.findUnique({ where: { loginId: v.value.loginId } })) {
    return { error: "入力を確かめてください。", fieldErrors: { loginId: USER_MESSAGES.loginIdDup } };
  }
  const password = generateInitialPassword(12);
  try {
    await prisma.user.create({ data: { ...v.value, passwordHash: await hashPassword(password) } });
  } catch {
    // 同時に同じ ID で追加されたとき
    return { error: "入力を確かめてください。", fieldErrors: { loginId: USER_MESSAGES.loginIdDup } };
  }
  revalidatePath("/users");
  return { created: { name: v.value.name, loginId: v.value.loginId, password, nonce: Date.now() } };
}

export type UserChangeResult = { ok: true; password?: string } | { ok: false; message: string };

/** 役割を変える */
export async function changeRole(userId: number, role: RoleCode): Promise<UserChangeResult> {
  await requireManager();
  if (role !== "MANAGER" && role !== "STAFF") return { ok: false, message: "この変更はできません。" };
  return prisma.$transaction(async (tx) => {
    const users = await tx.user.findMany({ select: { id: true, role: true, active: true } });
    const err = checkRoleChange(users, userId, role);
    if (err) return { ok: false as const, message: err };
    await tx.user.update({ where: { id: userId }, data: { role } });
    revalidatePath("/users");
    return { ok: true as const };
  });
}

/** パスワードを作り直す。今のログイン状態は消し、ロックも解除する */
export async function resetPassword(userId: number): Promise<UserChangeResult> {
  await requireManager();
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, message: "利用者が見つかりませんでした。" };
  const password = generateInitialPassword(12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password), failedCount: 0, lockedUntil: null } }),
    prisma.session.deleteMany({ where: { userId } }),
  ]);
  return { ok: true, password };
}

/** 利用停止／再開。停止したときは、その人のログイン状態を消す */
export async function setActive(userId: number, active: boolean): Promise<UserChangeResult> {
  const me = await requireManager();
  return prisma.$transaction(async (tx) => {
    if (!active) {
      const err = checkDeactivate(await tx.user.findMany({ select: { id: true, role: true, active: true } }), userId, me.id);
      if (err) return { ok: false as const, message: err };
      await tx.session.deleteMany({ where: { userId } });
    }
    const updated = await tx.user.updateMany({ where: { id: userId }, data: { active } });
    if (updated.count === 0) return { ok: false as const, message: "利用者が見つかりませんでした。" };
    revalidatePath("/users");
    return { ok: true as const };
  });
}
