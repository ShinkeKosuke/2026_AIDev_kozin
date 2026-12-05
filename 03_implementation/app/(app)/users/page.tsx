// SCR-09 利用者の管理（店長だけ）
import { requireManager } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { AppHeader } from "@/components/AppHeader";
import { TabBar } from "@/components/TabBar";
import { logout } from "../../login/actions";
import { UsersBoard } from "./UsersBoard";

export const metadata = { title: "利用者の管理｜はなまる商店" };
export const dynamic = "force-dynamic";

export default async function UsersPage() {
  const me = await requireManager();
  const users = await prisma.user.findMany({
    select: { id: true, name: true, loginId: true, role: true, active: true },
    orderBy: [{ active: "desc" }, { role: "asc" }, { id: "asc" }],
  });

  return (
    <>
      <AppHeader title="利用者の管理" sub="店長だけが使える画面です" backHref="/" />
      <main className="app-main">
        <UsersBoard users={users} meId={me.id} />
        <form action={logout} className="logout">
          <button type="submit" className="btn-text">
            ログアウト
          </button>
        </form>
      </main>
      <TabBar active="none" role={me.role} />
    </>
  );
}
