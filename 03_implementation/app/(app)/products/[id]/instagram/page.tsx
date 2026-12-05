// SCR-08 Instagram 投稿文の下書き（店長だけ）
import { notFound } from "next/navigation";
import { requireManager } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { AppHeader } from "@/components/AppHeader";
import { TabBar } from "@/components/TabBar";
import { InstagramForm } from "./InstagramForm";

export const metadata = { title: "投稿文の下書き｜はなまる商店" };
export const dynamic = "force-dynamic";

export default async function InstagramPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireManager();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const p = await prisma.product.findUnique({ where: { id: Number(id) }, select: { id: true, name: true } });
  if (!p) notFound();
  return (
    <>
      <AppHeader title="投稿文の下書き" sub={p.name} backHref="/products" />
      <InstagramForm productId={p.id} hasKey={Boolean(process.env.ANTHROPIC_API_KEY)} />
      <TabBar active="products" role={user.role} />
    </>
  );
}
