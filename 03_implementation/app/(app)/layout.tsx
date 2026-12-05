// ログインが必要な画面のまとまり。ここに入る画面は、ログインしていなければログイン画面へ移る
import { requireUser } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <>{children}</>;
}
