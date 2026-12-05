// お店の設定（CLAUDE.md 4-3 B・G）。店長が SCR-11 で変える
import { prisma } from "@/lib/db";
import { SETTING_DEFAULTS, SETTING_KEYS, parseClosedWeekdays } from "@/lib/rules/settings";

export type ShopSettings = {
  /** 在庫が何個以下でお知らせするか */
  lowStockThreshold: number;
  /** 定休日の曜日（0=日 … 6=土）。空なら定休日なし */
  closedWeekdays: number[];
};

export async function getSettings(): Promise<ShopSettings> {
  const rows = await prisma.setting.findMany();
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const threshold = Number(map.get(SETTING_KEYS.lowStock) ?? SETTING_DEFAULTS.lowStockThreshold);
  let closed = parseClosedWeekdays(map.get(SETTING_KEYS.closedWeekdays) ?? null);
  // 全部の曜日が定休日になっていたら（DB を直接書き換えたときなど）、営業日の計算が止まらないよう初期値にする
  if (closed.length >= 7) closed = [...SETTING_DEFAULTS.closedWeekdays];
  return { lowStockThreshold: Number.isInteger(threshold) && threshold >= 0 ? threshold : SETTING_DEFAULTS.lowStockThreshold, closedWeekdays: closed };
}
