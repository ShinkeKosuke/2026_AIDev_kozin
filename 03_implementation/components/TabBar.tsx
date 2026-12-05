// 画面下のタブバー（全画面共通）。スタッフには「売上」を出さない
import Link from "next/link";
import type { Role } from "@/lib/auth/session";

export type TabKey = "home" | "orders" | "sales" | "products" | "none";

const TABS: { key: Exclude<TabKey, "none">; href: string; label: string; managerOnly?: boolean }[] = [
  { key: "home", href: "/", label: "ホーム" },
  { key: "orders", href: "/orders", label: "注文" },
  { key: "sales", href: "/sales", label: "売上", managerOnly: true },
  { key: "products", href: "/products", label: "商品" },
];

export function TabBar({ active, role }: { active: TabKey; role: Role }) {
  const tabs = TABS.filter((t) => !t.managerOnly || role === "MANAGER");
  return (
    <nav className="tabbar" aria-label="メインメニュー" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      {tabs.map((t) => (
        <Link key={t.key} href={t.href} className={t.key === active ? "tab active" : "tab"} aria-current={t.key === active ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
