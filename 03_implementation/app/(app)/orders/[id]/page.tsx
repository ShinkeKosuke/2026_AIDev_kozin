// SCR-03 電話注文の変更（受付・準備完了の注文だけ）
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { isEditable, type OrderStatusCode } from "@/lib/rules/orders";
import { TabBar } from "@/components/TabBar";
import { OrderForm } from "../OrderForm";
import { getOrderFormContext } from "../formData";

export const metadata = { title: "注文を変更する｜はなまる商店" };
export const dynamic = "force-dynamic";

export default async function EditOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const order = await prisma.order.findUnique({ where: { id: Number(id) }, include: { items: { orderBy: { id: "asc" } } } });
  if (!order) notFound();
  if (!isEditable(order.status as OrderStatusCode)) redirect("/orders?done=locked");

  const ctx = await getOrderFormContext();
  return (
    <>
      <OrderForm
        {...ctx}
        orderId={order.id}
        keptPrices={Object.fromEntries(order.items.map((i) => [i.productId, i.price]))}
        initial={{
          customerName: order.customerName,
          phone: order.phone,
          items: order.items.map((i) => ({ productId: i.productId, qty: i.qty })),
          pickupDate: order.pickupDate,
          pickupTime: order.pickupTime ?? "",
          memo: order.memo ?? "",
        }}
      />
      <TabBar active="orders" role={user.role} />
    </>
  );
}
