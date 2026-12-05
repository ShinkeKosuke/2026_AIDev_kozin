// 保存や確定のあとに出す短いお知らせ（全画面共通のきまり「短いお知らせ」）
export function Flash({ message, tone = "ok" }: { message?: string | null; tone?: "ok" | "error" }) {
  if (!message) return null;
  return (
    <p className={tone === "ok" ? "flash" : "alert"} role={tone === "ok" ? "status" : "alert"}>
      {message}
    </p>
  );
}
