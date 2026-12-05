// SCR-10 商品の登録（店長だけ）
import { requireManager } from "@/lib/auth/session";
import { TabBar } from "@/components/TabBar";
import { ProductForm } from "../ProductForm";

export const metadata = { title: "商品の登録｜はなまる商店" };

export default async function NewProductPage() {
  const user = await requireManager();
  return (
    <>
      <ProductForm
        initial={{ name: "", price: "", shelfLifeDays: "", allergens: [], allergenOther: "", ingredients: "", content: "", storage: "", onlineTarget: false }}
      />
      <TabBar active="products" role={user.role} />
    </>
  );
}
