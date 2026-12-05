// SCR-10 商品の変更（店長だけ）
import { notFound } from "next/navigation";
import { requireManager } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { TabBar } from "@/components/TabBar";
import { ProductForm } from "../ProductForm";

export const metadata = { title: "商品の変更｜はなまる商店" };
export const dynamic = "force-dynamic";

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireManager();
  const { id } = await params;
  const { error } = await searchParams;
  if (!/^\d+$/.test(id)) notFound();
  const p = await prisma.product.findUnique({ where: { id: Number(id) } });
  if (!p) notFound();
  const agg = await prisma.lot.aggregate({ where: { productId: p.id, qtyRemaining: { gt: 0 } }, _sum: { qtyRemaining: true } });

  return (
    <>
      <ProductForm
        key={p.updatedAt.toISOString()}
        product={{ id: p.id, onSale: p.onSale, stock: agg._sum.qtyRemaining ?? 0, photoPath: p.photoPath }}
        topError={error === "dup" ? "同じ名前の商品がもう販売中のため、再開できません。名前を変えてから再開してください。" : null}
        initial={{
          name: p.name,
          price: String(p.price),
          shelfLifeDays: String(p.shelfLifeDays),
          allergens: (p.allergens as string[]) ?? [],
          allergenOther: p.allergenOther ?? "",
          ingredients: p.ingredients,
          content: p.content,
          storage: p.storage,
          onlineTarget: p.onlineTarget,
        }}
      />
      <TabBar active="products" role={user.role} />
    </>
  );
}
