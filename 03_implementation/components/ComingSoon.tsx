// まだ作っていない画面の仮の表示（タブやボタンの行き先が 404 にならないように）
import { AppHeader } from "./AppHeader";
import { TabBar, type TabKey } from "./TabBar";
import { Flash } from "./Flash";
import type { CurrentUser } from "@/lib/auth/session";

export function ComingSoon({ user, title, screenId, tab, flash }: { user: CurrentUser; title: string; screenId: string; tab: TabKey; flash?: string }) {
  return (
    <>
      <AppHeader title={title} backHref="/" />
      <main className="app-main">
        <Flash message={flash} />
        <p className="card">この画面（{screenId}）は、これから作ります。</p>
      </main>
      <TabBar active={tab} role={user.role} />
    </>
  );
}
