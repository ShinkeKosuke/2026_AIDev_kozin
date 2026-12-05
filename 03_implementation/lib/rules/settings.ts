// お店の設定のきまり（CLAUDE.md 4-3 B・G、画面設計書 SCR-11）
import { parseInteger } from "@/lib/rules/products";

export const SETTING_KEYS = { lowStock: "low_stock_threshold", closedWeekdays: "closed_weekdays" } as const;
export const SETTING_DEFAULTS = { lowStockThreshold: 5, closedWeekdays: [3] as number[] };
export const LOW_STOCK_MAX = 99;

export const SETTING_MESSAGES = {
  lowStock: `お知らせする在庫数を 0〜${LOW_STOCK_MAX} の数字で入れてください`,
  closedAll: "定休日は6日までにしてください（営業する日が1日もなくなります）",
} as const;

/** 保存してある定休日（"3" や "0,3"、定休日なしは ""）を曜日の番号にする。未設定（null）のときは初期値（水曜） */
export function parseClosedWeekdays(text: string | null | undefined): number[] {
  if (text == null) return [...SETTING_DEFAULTS.closedWeekdays];
  const days = text
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^[0-6]$/.test(s))
    .map(Number);
  return [...new Set(days)].sort((a, b) => a - b);
}

export function closedWeekdaysToText(days: readonly number[]): string {
  return [...new Set(days)].sort((a, b) => a - b).join(",");
}

export type SettingsInput = { lowStockThreshold: number; closedWeekdays: number[] };
export type SettingsErrors = Partial<Record<"lowStock" | "closedWeekdays", string>>;

/** 設定画面の入力チェック */
export function validateSettings(raw: { lowStock: string; closedWeekdays: readonly string[] }): { ok: true; value: SettingsInput } | { ok: false; errors: SettingsErrors } {
  const errors: SettingsErrors = {};
  const n = parseInteger(raw.lowStock);
  if (n === null || n < 0 || n > LOW_STOCK_MAX) errors.lowStock = SETTING_MESSAGES.lowStock;
  const days = parseClosedWeekdays(raw.closedWeekdays.join(","));
  if (days.length >= 7) errors.closedWeekdays = SETTING_MESSAGES.closedAll;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { lowStockThreshold: n as number, closedWeekdays: days } };
}
