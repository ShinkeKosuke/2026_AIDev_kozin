// SCR-03 電話注文の登録
import { requireUser } from "@/lib/auth/session";
import { defaultPickupDate } from "@/lib/rules/orders";
import { TabBar } from "@/components/TabBar";
import { OrderForm } from "../OrderForm";
import { getOrderFormContext } from "../formData";

export const metadata = { title: "注文を登録する｜はなまる商店" };
export const dynamic = "force-dynamic";

export default async function NewOrderPage() {
  const user = await requireUser();
  const ctx = await getOrderFormContext();
  return (
    <>
      <OrderForm
        {...ctx}
        initial={{ customerName: "", phone: "", items: [], pickupDate: defaultPickupDate(ctx.today, ctx.closedWeekdays), pickupTime: "", memo: "" }}
      />
      <TabBar active="orders" role={user.role} />
    </>
  );
}
