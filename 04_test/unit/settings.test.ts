// お店の設定のきまりのテスト（画面設計書 SCR-11）
import { describe, expect, it } from "vitest";
import { SETTING_MESSAGES, closedWeekdaysToText, parseClosedWeekdays, validateSettings } from "@/lib/rules/settings";

describe("定休日の読み書き", () => {
  it("保存した文字を曜日の番号にする。並べ替え、同じものは1つ", () => {
    expect(parseClosedWeekdays("3")).toEqual([3]);
    expect(parseClosedWeekdays("3, 0,3")).toEqual([0, 3]);
    expect(closedWeekdaysToText([3, 0, 3])).toBe("0,3");
  });
  it("空の文字は「定休日なし」。未設定（null）は初期値の水曜", () => {
    expect(parseClosedWeekdays("")).toEqual([]);
    expect(parseClosedWeekdays(null)).toEqual([3]);
  });
  it("0〜6 以外は無視する", () => {
    expect(parseClosedWeekdays("7,-1,x,2")).toEqual([2]);
  });
});

describe("設定の入力チェック", () => {
  it("お知らせする在庫数は 0〜99。全角の数字も読む", () => {
    expect(validateSettings({ lowStock: "５", closedWeekdays: ["3"] })).toEqual({ ok: true, value: { lowStockThreshold: 5, closedWeekdays: [3] } });
    expect(validateSettings({ lowStock: "0", closedWeekdays: [] })).toEqual({ ok: true, value: { lowStockThreshold: 0, closedWeekdays: [] } });
    expect(validateSettings({ lowStock: "100", closedWeekdays: [] })).toEqual({ ok: false, errors: { lowStock: SETTING_MESSAGES.lowStock } });
    expect(validateSettings({ lowStock: "", closedWeekdays: [] })).toEqual({ ok: false, errors: { lowStock: SETTING_MESSAGES.lowStock } });
  });
  it("7曜日すべてを定休日にはできない", () => {
    const r = validateSettings({ lowStock: "5", closedWeekdays: ["0", "1", "2", "3", "4", "5", "6"] });
    expect(r).toEqual({ ok: false, errors: { closedWeekdays: SETTING_MESSAGES.closedAll } });
  });
});
