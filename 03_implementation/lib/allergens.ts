// 特定原材料8品目（CLAUDE.md 4-3 A）。データベースにはコードで保存し、画面には日本語で出す。
export const ALLERGENS = [
  { code: "shrimp", label: "えび" },
  { code: "crab", label: "かに" },
  { code: "walnut", label: "くるみ" },
  { code: "wheat", label: "小麦" },
  { code: "buckwheat", label: "そば" },
  { code: "egg", label: "卵" },
  { code: "milk", label: "乳" },
  { code: "peanut", label: "落花生" },
] as const;

export type AllergenCode = (typeof ALLERGENS)[number]["code"];

export function allergenLabels(codes: readonly string[]): string[] {
  return ALLERGENS.filter((a) => codes.includes(a.code)).map((a) => a.label);
}
