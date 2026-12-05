// 朝の製造数のきまり（画面設計書 SCR-02、CLAUDE.md 4-2・4-3 B）
import { addDays } from "@/lib/date";

export const MAX_PRODUCTION_QTY = 999;

/** 製造数の初期値 ＝ 前の営業日の売れた数 ＋ 今日お渡しの取り置き数 */
export function defaultProductionQty(previousSold: number, reservedToday: number): number {
  return Math.max(0, previousSold) + Math.max(0, reservedToday);
}

/** 期限日 ＝ 製造日 ＋ 賞味期限の日数（例：12/5 製造・3日 → 12/8） */
export function expiryDate(madeOn: string, shelfLifeDays: number): string {
  return addDays(madeOn, shelfLifeDays);
}

/** 製造数として正しい値か（0〜999 の整数） */
export function isValidProductionQty(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_PRODUCTION_QTY;
}
