// 商品の Excel（.xlsx）の読み書き（サーバー側だけで使う）
// 列は見出しの言葉で探すので、列の順番がちがっていても読める。
import ExcelJS from "exceljs";
import { allergenLabels } from "@/lib/allergens";
import { parseAllergenText, parseYes, validateProduct, type RawProductInput } from "@/lib/rules/products";

export const TEMPLATE_COLUMNS = [
  { key: "name", header: "商品名", width: 22, match: ["商品名", "品名", "名前"] },
  { key: "price", header: "価格（税込）", width: 12, match: ["価格", "値段", "売価"] },
  { key: "shelfLifeDays", header: "賞味期限（製造日から○日）", width: 16, match: ["賞味期限", "日持ち"] },
  { key: "allergens", header: "アレルゲン（小麦、卵、乳 など）", width: 26, match: ["アレルゲン", "アレルギー"] },
  { key: "ingredients", header: "原材料", width: 40, match: ["原材料"] },
  { key: "content", header: "内容量", width: 12, match: ["内容量", "入数", "量"] },
  { key: "storage", header: "保存方法", width: 26, match: ["保存"] },
  { key: "onlineTarget", header: "ネット出品（○）", width: 12, match: ["ネット", "出品", "通販"] },
] as const;

type ColumnKey = (typeof TEMPLATE_COLUMNS)[number]["key"];

export type ImportRow = {
  /** Excel の行番号 */
  row: number;
  value: RawProductInput;
  /** 同じ名前の商品がすでにあるか */
  exists?: boolean;
};

function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return "";
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("result" in v) return String(v.result ?? "");
    if ("text" in v) return String(v.text);
    return "";
  }
  return String(v);
}

export async function readProductWorkbook(
  buffer: Buffer,
): Promise<{ ok: true; rows: ImportRow[]; errors: { row: number; message: string }[] } | { ok: false; message: string }> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    return { ok: false, message: "このファイルは読み込めません。Excel の .xlsx ファイルを選んでください。" };
  }
  const ws = wb.worksheets[0];
  if (!ws) return { ok: false, message: "シートが見つかりませんでした。" };

  // 1行目の見出しから列を探す
  const header = ws.getRow(1);
  const colOf = new Map<ColumnKey, number>();
  header.eachCell((cell, col) => {
    const text = cellText(cell).replace(/\s/g, "");
    if (text.includes("ほか") || text.includes("その他")) return;
    const hit = TEMPLATE_COLUMNS.find((c) => !colOf.has(c.key) && c.match.some((m) => text.includes(m)));
    if (hit) colOf.set(hit.key, col);
  });
  const missing = TEMPLATE_COLUMNS.filter((c) => c.key !== "onlineTarget" && c.key !== "allergens" && !colOf.has(c.key));
  if (missing.length > 0) {
    return { ok: false, message: `1行目に見出し「${missing.map((m) => m.header).join("」「")}」が見つかりませんでした。ひな形を使ってください。` };
  }

  const rows: ImportRow[] = [];
  const errors: { row: number; message: string }[] = [];
  ws.eachRow((r, rowNumber) => {
    if (rowNumber === 1) return;
    const get = (k: ColumnKey) => (colOf.has(k) ? cellText(r.getCell(colOf.get(k)!)).trim() : "");
    if (TEMPLATE_COLUMNS.every((c) => get(c.key) === "")) return; // 空の行はとばす
    const allergen = parseAllergenText(get("allergens"));
    const raw: RawProductInput = {
      name: get("name"),
      price: get("price"),
      shelfLifeDays: get("shelfLifeDays"),
      allergens: allergen.codes,
      allergenOther: allergen.other,
      ingredients: get("ingredients"),
      content: get("content"),
      storage: get("storage"),
      onlineTarget: parseYes(get("onlineTarget")),
    };
    const v = validateProduct(raw);
    if (!v.ok) {
      errors.push({ row: rowNumber, message: Object.values(v.errors).join("・") });
      return;
    }
    if (rows.some((x) => x.value.name === v.value.name)) {
      errors.push({ row: rowNumber, message: "同じ商品名の行がほかにもあります" });
      return;
    }
    rows.push({ row: rowNumber, value: { ...raw, name: v.value.name, price: String(v.value.price), shelfLifeDays: String(v.value.shelfLifeDays) } });
  });
  if (rows.length > 200) return { ok: false, message: "一度に取り込めるのは200行までです。" };
  return { ok: true, rows, errors };
}

/** ひな形（今の商品を入れたもの）を作る */
export async function buildTemplate(
  products: { name: string; price: number; shelfLifeDays: number; allergens: string[]; allergenOther: string | null; ingredients: string; content: string; storage: string; onlineTarget: boolean }[],
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("商品");
  ws.columns = TEMPLATE_COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  ws.getRow(1).font = { bold: true };
  for (const p of products) {
    ws.addRow({
      name: p.name,
      price: p.price,
      shelfLifeDays: p.shelfLifeDays,
      allergens: [...allergenLabels(p.allergens), ...(p.allergenOther ? [p.allergenOther] : [])].join("、"),
      ingredients: p.ingredients,
      content: p.content,
      storage: p.storage,
      onlineTarget: p.onlineTarget ? "○" : "",
    });
  }
  ws.views = [{ state: "frozen", ySplit: 1 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
