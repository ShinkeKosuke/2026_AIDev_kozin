// Excel のひな形（今の商品入り）をダウンロードする（店長だけ）
import { requireManager } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { buildTemplate } from "@/lib/excel";
import { todayInTokyo } from "@/lib/date";

export async function GET() {
  await requireManager();
  const products = await prisma.product.findMany({ where: { onSale: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  const buf = await buildTemplate(products.map((p) => ({ ...p, allergens: (p.allergens as string[]) ?? [] })));
  const filename = encodeURIComponent(`はなまる商店_商品_${todayInTokyo()}.xlsx`);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${filename}`,
      "Cache-Control": "no-store",
    },
  });
}
