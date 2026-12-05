"use server";
// SCR-11 お店の設定を保存する（店長だけ）
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth/session";
import { todayInTokyo, weekdayOf, formatYmdJapanese } from "@/lib/date";
import { SETTING_KEYS, closedWeekdaysToText, validateSettings, type SettingsErrors } from "@/lib/rules/settings";

export type SettingsState = {
  error?: string;
  fieldErrors?: SettingsErrors;
  saved?: { nonce: number; warning?: string };
};

export async function saveSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  await requireManager();
  const v = validateSettings({
    lowStock: String(formData.get("lowStock") ?? ""),
    closedWeekdays: formData.getAll("closedWeekdays").map(String),
  });
  if (!v.ok) return { error: "入力を確かめてください。", fieldErrors: v.errors };

  const values: [string, string][] = [
    [SETTING_KEYS.lowStock, String(v.value.lowStockThreshold)],
    [SETTING_KEYS.closedWeekdays, closedWeekdaysToText(v.value.closedWeekdays)],
  ];
  await prisma.$transaction(values.map(([key, value]) => prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } })));

  // 新しい定休日に受け取りの注文が入っていたら知らせる（注文は自動では動かさない）
  let warning: string | undefined;
  if (v.value.closedWeekdays.length > 0) {
    const orders = await prisma.order.findMany({
      where: { pickupDate: { gte: todayInTokyo() }, status: { in: ["RECEIVED", "READY"] } },
      select: { pickupDate: true },
      orderBy: { pickupDate: "asc" },
    });
    const hit = orders.filter((o) => v.value.closedWeekdays.includes(weekdayOf(o.pickupDate)));
    if (hit.length > 0) {
      const dates = [...new Set(hit.map((o) => formatYmdJapanese(o.pickupDate)))].slice(0, 3).join("、");
      warning = `定休日に受け取りの注文が ${hit.length}件あります（${dates}${hit.length > 3 ? " など" : ""}）。注文一覧で受け取り日を確かめてください。`;
    }
  }
  revalidatePath("/", "layout");
  return { saved: { nonce: Date.now(), warning } };
}
