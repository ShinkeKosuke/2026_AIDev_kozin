"use server";
// SCR-03 電話注文の登録・変更・取り消し、SCR-04 注文の状態の変更
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth/session";
import { todayInTokyo } from "@/lib/date";
import { getSettings } from "@/lib/settings";
import {
  ORDER_LIMITS,
  checkPickupDate,
  isAllowedStatusChange,
  isEditable,
  isValidPhone,
  mergeItems,
  orderTotal,
  pickupTimeSlots,
  type OrderStatusCode,
} from "@/lib/rules/orders";

export type OrderFormState = {
  error?: string;
  fieldErrors?: Partial<Record<"customerName" | "phone" | "items" | "pickupDate" | "memo", string>>;
};

const MSG = {
  name: "お名前を入れてください",
  phone: "電話番号を正しく入れてください",
  items: "商品を1つ以上えらんでください",
  qty: "1から99までの数を入れてください",
  date: "受け取り日をえらんでください",
  dateClosed: "定休日は受け取り日にできません",
  memo: `メモは${ORDER_LIMITS.memoMax}文字までにしてください`,
  notEditable: "この注文は、受け渡し済みか取り消し済みのため変更できません。",
};

export async function saveOrder(_prev: OrderFormState, formData: FormData): Promise<OrderFormState> {
  const user = await requireUser();
  const today = todayInTokyo();
  const { closedWeekdays } = await getSettings();

  const orderIdRaw = String(formData.get("orderId") ?? "");
  const orderId = /^\d+$/.test(orderIdRaw) ? Number(orderIdRaw) : null;
  const customerName = String(formData.get("customerName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const pickupDate = String(formData.get("pickupDate") ?? "");
  const pickupTimeRaw = String(formData.get("pickupTime") ?? "");
  const memo = String(formData.get("memo") ?? "").trim();

  const fieldErrors: OrderFormState["fieldErrors"] = {};
  if (customerName.length < 1 || customerName.length > ORDER_LIMITS.nameMax) fieldErrors.customerName = MSG.name;
  if (!isValidPhone(phone)) fieldErrors.phone = MSG.phone;
  const dateError = checkPickupDate(pickupDate, today, closedWeekdays);
  if (dateError) fieldErrors.pickupDate = dateError === "closed" ? MSG.dateClosed : MSG.date;
  if (memo.length > ORDER_LIMITS.memoMax) fieldErrors.memo = MSG.memo;
  const pickupTime = pickupTimeSlots().includes(pickupTimeRaw) ? pickupTimeRaw : null;

  const rawItems: { productId: number; qty: number }[] = [];
  let badQty = false;
  for (const [key, value] of formData.entries()) {
    const m = /^item_(\d+)$/.exec(key);
    if (!m) continue;
    const s = String(value).trim();
    const qty = /^\d{1,2}$/.test(s) ? Number(s) : NaN;
    if (!(qty >= ORDER_LIMITS.qtyMin && qty <= ORDER_LIMITS.qtyMax)) badQty = true;
    else rawItems.push({ productId: Number(m[1]), qty });
  }
  const items = mergeItems(rawItems);
  if (badQty) fieldErrors.items = MSG.qty;
  else if (items.length === 0 || items.some((i) => i.qty > ORDER_LIMITS.qtyMax)) fieldErrors.items = items.length === 0 ? MSG.items : MSG.qty;

  // 販売中の商品だけを受け付ける（変更のときは、すでに入っている商品も可）
  const existing = orderId
    ? await prisma.order.findUnique({ where: { id: orderId }, include: { items: true } })
    : null;
  if (orderId && !existing) return { error: "この注文は見つかりませんでした。" };
  if (existing && !isEditable(existing.status as OrderStatusCode)) return { error: MSG.notEditable };
  const products = await prisma.product.findMany({ where: { id: { in: items.map((i) => i.productId) } }, select: { id: true, price: true, onSale: true } });
  const productMap = new Map(products.map((p) => [p.id, p]));
  const keptPrice = new Map(existing?.items.map((i) => [i.productId, i.price]) ?? []);
  if (!fieldErrors.items && items.some((i) => !productMap.get(i.productId)?.onSale && !keptPrice.has(i.productId))) {
    fieldErrors.items = MSG.items;
  }
  if (Object.keys(fieldErrors).length > 0) return { error: "入力を確かめてください。", fieldErrors };

  // 価格は登録した時点のものを残す。変更で足した商品は今の価格
  const lines = items.map((i) => ({ ...i, price: keptPrice.get(i.productId) ?? productMap.get(i.productId)!.price }));
  const total = orderTotal(lines).amount;
  const data = { customerName, phone, pickupDate, pickupTime, memo: memo || null, total };

  if (existing) {
    const ok = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({ where: { id: existing.id, status: { in: ["RECEIVED", "READY"] } }, data });
      if (updated.count === 0) return false;
      await tx.orderItem.deleteMany({ where: { orderId: existing.id } });
      await tx.orderItem.createMany({ data: lines.map((l) => ({ orderId: existing.id, ...l })) });
      return true;
    });
    if (!ok) return { error: MSG.notEditable };
    redirect("/orders?done=updated");
  }

  await prisma.order.create({
    data: { ...data, channel: "PHONE", status: "RECEIVED", createdById: user.id, items: { create: lines } },
  });
  redirect("/orders?done=created");
}

/** この注文を取り消す（受付・準備完了のものだけ） */
export async function cancelOrder(formData: FormData): Promise<void> {
  await requireUser();
  const id = Number(formData.get("orderId"));
  if (!Number.isInteger(id)) redirect("/orders");
  const updated = await prisma.order.updateMany({ where: { id, status: { in: ["RECEIVED", "READY"] } }, data: { status: "CANCELLED" } });
  redirect(updated.count > 0 ? "/orders?done=cancelled" : "/orders");
}

export type StatusChangeResult = { ok: true } | { ok: false; message: string };

/** 一覧のボタン・「元にもどす」での状態の変更。from が今の状態と同じときだけ変える */
export async function changeOrderStatus(orderId: number, from: OrderStatusCode, to: OrderStatusCode): Promise<StatusChangeResult> {
  await requireUser();
  if (!Number.isInteger(orderId) || !isAllowedStatusChange(from, to)) {
    return { ok: false, message: "この変更はできません。" };
  }
  const updated = await prisma.order.updateMany({ where: { id: orderId, status: from }, data: { status: to } });
  revalidatePath("/orders");
  if (updated.count === 0) {
    return { ok: false, message: "ほかの人が先に変更しました。画面を新しくしました。" };
  }
  return { ok: true };
}
