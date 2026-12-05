// SCR-11 お店の設定（店長だけ）
import { requireManager } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { AppHeader } from "@/components/AppHeader";
import { TabBar } from "@/components/TabBar";
import { SettingsForm } from "./SettingsForm";

export const metadata = { title: "お店の設定｜はなまる商店" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const me = await requireManager();
  const settings = await getSettings();
  return (
    <>
      <AppHeader title="お店の設定" sub="店長だけが使える画面です" backHref="/" />
      <main className="app-main">
        <SettingsForm initial={settings} />
      </main>
      <TabBar active="none" role={me.role} />
    </>
  );
}
