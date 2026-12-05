// 閉店後の計算のきまり（画面設計書 SCR-05、CLAUDE.md 4-3 D・4-4）
// 画面（ブラウザ）とサーバーの両方で同じ計算を使うため、データベースなどに依存しない関数だけを置く。

/** 閉店前の時点で店にある製造ロット（前日から回した分と、今日作った分） */
export type LotOnHand = {
  id: number;
  madeOn: string;
  expiresOn: string;
  /** 閉店前の残り数（並べた数のうち、このロットの分） */
  qty: number;
};

export type ClosingInput = {
  /** 閉店後の入力日（YYYY-MM-DD） */
  date: string;
  lots: LotOnHand[];
  /** 閉店時の残り（入力値） */
  leftover: number;
  /** 試食・割れなど（任意） */
  wasteOther: number;
  /** その日の価格（円） */
  price: number;
};

export type LotOutcome = {
  id: number;
  expiresOn: string;
  /** このロットの残り（割り当てた数） */
  remaining: number;
  /** 明日も販売するか（false なら期限切れで廃棄） */
  carry: boolean;
};

export type ClosingResult = {
  displayed: number;
  leftover: number;
  wasteOther: number;
  sold: number;
  carryNext: number;
  wasteExpired: number;
  salesAmount: number;
  /** ロットごとの結果（残りを割り当てたロットだけ） */
  lots: LotOutcome[];
};

export type ClosingError = "leftoverRange" | "wasteOtherRange";

export function displayedCount(lots: readonly LotOnHand[]): number {
  return lots.reduce((sum, l) => sum + l.qty, 0);
}

/** 入力日が期限日以内なら明日も販売（期限の当日も明日も販売） */
export function canCarryOver(date: string, expiresOn: string): boolean {
  return date <= expiresOn;
}

/**
 * 閉店後の計算。
 * ・売れた数 ＝ 並べた数 − 閉店時の残り − 試食・割れなど
 * ・残りは、古いロットから先に売れたとみなし、新しいロットから順に割り当てる
 * ・割り当てたロットごとに、入力日 ≦ 期限日 なら明日も販売、入力日 ＞ 期限日 なら廃棄
 */
export function computeClosing(input: ClosingInput): { ok: true; result: ClosingResult } | { ok: false; error: ClosingError } {
  const displayed = displayedCount(input.lots);
  const { leftover, wasteOther } = input;
  if (!Number.isInteger(leftover) || leftover < 0 || leftover > displayed) {
    return { ok: false, error: "leftoverRange" };
  }
  if (!Number.isInteger(wasteOther) || wasteOther < 0 || wasteOther > displayed - leftover) {
    return { ok: false, error: "wasteOtherRange" };
  }

  const newestFirst = [...input.lots].sort((a, b) => (a.madeOn === b.madeOn ? b.id - a.id : a.madeOn < b.madeOn ? 1 : -1));
  let rest = leftover;
  const lots: LotOutcome[] = [];
  for (const lot of newestFirst) {
    if (rest <= 0) break;
    const take = Math.min(rest, lot.qty);
    if (take > 0) {
      lots.push({ id: lot.id, expiresOn: lot.expiresOn, remaining: take, carry: canCarryOver(input.date, lot.expiresOn) });
      rest -= take;
    }
  }

  const carryNext = lots.filter((l) => l.carry).reduce((s, l) => s + l.remaining, 0);
  const wasteExpired = leftover - carryNext;
  const sold = displayed - leftover - wasteOther;
  return {
    ok: true,
    result: { displayed, leftover, wasteOther, sold, carryNext, wasteExpired, salesAmount: sold * input.price, lots },
  };
}

/** 画面のラベル用：期限日ごとにまとめる（例：明日も販売 2個（期限 12/8）） */
export function groupByExpiry(lots: readonly LotOutcome[], carry: boolean): { expiresOn: string; qty: number }[] {
  const map = new Map<string, number>();
  for (const l of lots) if (l.carry === carry) map.set(l.expiresOn, (map.get(l.expiresOn) ?? 0) + l.remaining);
  return [...map.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([expiresOn, qty]) => ({ expiresOn, qty }));
}
