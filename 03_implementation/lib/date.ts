// 日付は日本時間で扱う（画面設計書 一覧「全画面共通のきまり」）。
// 営業日の日付は "YYYY-MM-DD" の文字で扱う。
const TZ = "Asia/Tokyo";
export const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

function partsInTokyo(date: Date): { y: number; m: number; d: number; w: number } {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric", weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  const w = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), w };
}

/** 日本時間の今日（YYYY-MM-DD） */
export function todayInTokyo(now: Date = new Date()): string {
  const { y, m, d } = partsInTokyo(now);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** 「12月5日（土）」の形 */
export function formatJapaneseDate(now: Date = new Date()): string {
  const { m, d, w } = partsInTokyo(now);
  return `${m}月${d}日（${WEEKDAYS[w]}）`;
}

function ymdToUtc(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function utcToYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** YYYY-MM-DD に日数を足す（マイナスも可） */
export function addDays(ymd: string, days: number): string {
  const d = ymdToUtc(ymd);
  d.setUTCDate(d.getUTCDate() + days);
  return utcToYmd(d);
}

/** 曜日（0=日 … 6=土） */
export function weekdayOf(ymd: string): number {
  return ymdToUtc(ymd).getUTCDay();
}

/** 「12/5」の形 */
export function formatShortDate(ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${m}/${d}`;
}

/** 「12月5日（土）」の形（YYYY-MM-DD から） */
export function formatYmdJapanese(ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${m}月${d}日（${WEEKDAYS[weekdayOf(ymd)]}）`;
}

/** 前の営業日（定休日をとばす） */
export function previousBusinessDay(ymd: string, closedWeekdays: readonly number[]): string {
  let d = addDays(ymd, -1);
  for (let i = 0; i < 7 && closedWeekdays.includes(weekdayOf(d)); i++) d = addDays(d, -1);
  return d;
}

/** 次の営業日（定休日をとばす） */
export function nextBusinessDay(ymd: string, closedWeekdays: readonly number[]): string {
  let d = addDays(ymd, 1);
  for (let i = 0; i < 7 && closedWeekdays.includes(weekdayOf(d)); i++) d = addDays(d, 1);
  return d;
}
