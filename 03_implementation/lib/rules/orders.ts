// 注文のきまり（画面設計書 SCR-03・SCR-04、CLAUDE.md 4-3 C）
// 画面（ブラウザ）とサーバーの両方で使うため、データベースに依存しない関数だけを置く。
import { addDays, weekdayOf } from "@/lib/date";

export const ORDER_LIMITS = {
  nameMax: 20,
  memoMax: 100,
  qtyMin: 1,
  qtyMax: 99,
  /** 受け取り日は今日から何日後まで選べるか */
  pickupDaysAhead: 30,
} as const;

/**
 * 受け取り時間の選択肢を作る営業時間（仮）。
 * 営業時間は要件にまだ書かれていないため、10:00〜18:00 として置いている。変えるときはここだけ直す。
 */
export const BUSINESS_HOURS = { open: "10:00", close: "18:00" } as const;

export type OrderStatusCode = "RECEIVED" | "READY" | "HANDED_OVER" | "CANCELLED";

export const STATUS_LABELS: Record<OrderStatusCode, string> = {
  RECEIVED: "受付",
  READY: "準備完了",
  HANDED_OVER: "受け渡し済み",
  CANCELLED: "取り消し",
};

/** 30分きざみの受け取り時間（営業時間内） */
export function pickupTimeSlots(open: string = BUSINESS_HOURS.open, close: string = BUSINESS_HOURS.close): string[] {
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const slots: string[] = [];
  for (let m = toMin(open); m <= toMin(close); m += 30) {
    slots.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return slots;
}

/** 電話番号：数字とハイフンだけで、数字が10〜11けた */
export function isValidPhone(value: string): boolean {
  const v = value.trim();
  if (!/^[0-9-]+$/.test(v)) return false;
  const digits = v.replace(/-/g, "").length;
  return digits >= 10 && digits <= 11;
}

export type PickupDateError = "format" | "past" | "tooFar" | "closed";

/** 受け取り日：今日〜30日後で、定休日ではない日 */
export function checkPickupDate(date: string, today: string, closedWeekdays: readonly number[]): PickupDateError | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) return "format";
  if (date < today) return "past";
  if (date > addDays(today, ORDER_LIMITS.pickupDaysAhead)) return "tooFar";
  if (closedWeekdays.includes(weekdayOf(date))) return "closed";
  return null;
}

/** 新しい注文の受け取り日の初期値：明日（明日が定休日なら次の営業日） */
export function defaultPickupDate(today: string, closedWeekdays: readonly number[]): string {
  let d = addDays(today, 1);
  for (let i = 0; i < 7 && closedWeekdays.includes(weekdayOf(d)); i++) d = addDays(d, 1);
  return d;
}

/** 同じ商品の行を1行にまとめ、数が 0 の行を消す */
export function mergeItems(items: readonly { productId: number; qty: number }[]): { productId: number; qty: number }[] {
  const map = new Map<number, number>();
  for (const i of items) {
    if (i.qty > 0) map.set(i.productId, (map.get(i.productId) ?? 0) + i.qty);
  }
  return [...map.entries()].map(([productId, qty]) => ({ productId, qty }));
}

export function orderTotal(items: readonly { qty: number; price: number }[]): { count: number; amount: number } {
  return items.reduce((t, i) => ({ count: t.count + i.qty, amount: t.amount + i.qty * i.price }), { count: 0, amount: 0 });
}

/** 一覧のボタンで進める状態の変化（受付 → 準備完了 → 受け渡し済み） */
export function nextStatus(status: OrderStatusCode): OrderStatusCode | null {
  if (status === "RECEIVED") return "READY";
  if (status === "READY") return "HANDED_OVER";
  return null;
}

/** 状態の変更として認めるか（進める、または「元にもどす」で1つ戻す） */
export function isAllowedStatusChange(from: OrderStatusCode, to: OrderStatusCode): boolean {
  return nextStatus(from) === to || nextStatus(to) === from;
}

/** 変更・取り消しができる注文か（受付・準備完了だけ） */
export function isEditable(status: OrderStatusCode): boolean {
  return status === "RECEIVED" || status === "READY";
}
