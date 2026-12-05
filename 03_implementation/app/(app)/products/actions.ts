"use server";
// SCR-07 在庫の修正・Excel の取り込み、SCR-10 商品の登録・変更・販売をやめる（すべて店長だけ）
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireManager } from "@/lib/auth/session";
import { todayInTokyo } from "@/lib/date";
import { expiryDate } from "@/lib/rules/production";
import { PRODUCT_MESSAGES, lotToDecrease, validateProduct, type ProductField, type ProductInput, type RawProductInput } from "@/lib/rules/products";
import { deleteProductPhoto, saveProductPhoto } from "@/lib/photos";
import { readProductWorkbook, type ImportRow } from "@/lib/excel";

// ---------- 在庫の修正（SCR-07） ----------

export type StockResult = { ok: true; stock: number; lotId: number } | { ok: false; message: string };

/**
 * 在庫を1つ増やす／減らす。在庫修正の記録を残す。
 * lotId を渡したとき（「元にもどす」）は、そのロットを直す。
 */
export async function adjustStock(productId: number, diff: 1 | -1, lotId?: number): Promise<StockResult> {
  const user = await requireManager();
  if (!Number.isInteger(productId) || (diff !== 1 && diff !== -1)) return { ok: false, message: "この変更はできません。" };
  const today = todayInTokyo();

  const result = await prisma.$transaction(async (tx): Promise<StockResult> => {
    const product = await tx.product.findUnique({ where: { id: productId } });
    if (!product) return { ok: false, message: "商品が見つかりませんでした。" };

    let targetId: number;
    if (lotId !== undefined) {
      const lot = await tx.lot.findFirst({ where: { id: lotId, productId } });
      if (!lot || lot.qtyRemaining + diff < 0) return { ok: false, message: "元にもどせませんでした。画面を新しくしました。" };
      targetId = lot.id;
    } else if (diff === -1) {
      const lots = await tx.lot.findMany({ where: { productId, qtyRemaining: { gt: 0 } }, select: { id: true, madeOn: true, qtyRemaining: true } });
      const lot = lotToDecrease(lots);
      if (!lot) return { ok: false, message: "在庫が0のため、これ以上減らせません。" };
      targetId = lot.id;
    } else {
      // ＋ は今日のロットに足す（なければ今日の日付で作る）
      const lot = await tx.lot.findFirst({ where: { productId, madeOn: today }, orderBy: { id: "desc" } });
      targetId =
        lot?.id ??
        (await tx.lot.create({ data: { productId, madeOn: today, expiresOn: expiryDate(today, product.shelfLifeDays), qtyMade: 0, qtyRemaining: 0 } })).id;
    }

    await tx.lot.update({ where: { id: targetId }, data: { qtyRemaining: { increment: diff } } });
    await tx.stockAdjustment.create({ data: { productId, diff, userId: user.id } });
    const agg = await tx.lot.aggregate({ where: { productId, qtyRemaining: { gt: 0 } }, _sum: { qtyRemaining: true } });
    return { ok: true, stock: agg._sum.qtyRemaining ?? 0, lotId: targetId };
  });
  revalidatePath("/products");
  return result;
}

// ---------- 商品の登録・変更（SCR-10） ----------

export type ProductFormState = {
  error?: string;
  fieldErrors?: Partial<Record<ProductField | "photo", string>>;
};

function rawFromForm(formData: FormData): RawProductInput {
  const s = (k: string) => String(formData.get(k) ?? "");
  return {
    name: s("name"),
    price: s("price"),
    shelfLifeDays: s("shelfLifeDays"),
    allergens: formData.getAll("allergens").map(String),
    allergenOther: s("allergenOther"),
    ingredients: s("ingredients"),
    content: s("content"),
    storage: s("storage"),
    onlineTarget: formData.get("onlineTarget") === "on",
  };
}

async function nameTaken(name: string, exceptId?: number): Promise<boolean> {
  return (await prisma.product.count({ where: { name, onSale: true, ...(exceptId ? { id: { not: exceptId } } : {}) } })) > 0;
}

export async function saveProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireManager();
  const idRaw = String(formData.get("productId") ?? "");
  const productId = /^\d+$/.test(idRaw) ? Number(idRaw) : null;
  const existing = productId ? await prisma.product.findUnique({ where: { id: productId } }) : null;
  if (productId && !existing) return { error: "商品が見つかりませんでした。" };

  const v = validateProduct(rawFromForm(formData));
  const fieldErrors: ProductFormState["fieldErrors"] = v.ok ? {} : { ...v.errors };
  if (v.ok && (existing?.onSale ?? true) && (await nameTaken(v.value.name, existing?.id))) fieldErrors.name = PRODUCT_MESSAGES.nameDup;

  const photo = formData.get("photo");
  const hasPhoto = photo instanceof File && photo.size > 0;
  let photoPath: string | undefined;
  if (hasPhoto && Object.keys(fieldErrors).length === 0) {
    const saved = await saveProductPhoto(photo);
    if (saved.ok) photoPath = saved.path;
    else fieldErrors.photo = PRODUCT_MESSAGES.photo;
  }
  if (!v.ok || Object.keys(fieldErrors).length > 0) {
    return { error: PRODUCT_MESSAGES.required, fieldErrors };
  }

  const removePhoto = formData.get("removePhoto") === "on";
  // 賞味期限の日数を変えても、すでにあるロットの期限日は変えない（これから作るロットにだけ使う）
  // 価格を変えても、過去の記録・登録済みの注文の金額は変えない（記録側に価格を残している）
  const data = { ...v.value, allergens: v.value.allergens };
  if (existing) {
    await prisma.product.update({
      where: { id: existing.id },
      data: { ...data, ...(photoPath ? { photoPath } : removePhoto ? { photoPath: null } : {}) },
    });
    if (photoPath || removePhoto) await deleteProductPhoto(existing.photoPath);
    redirect("/products?done=updated");
  }
  const last = await prisma.product.aggregate({ _max: { sortOrder: true } });
  await prisma.product.create({ data: { ...data, photoPath: photoPath ?? null, sortOrder: (last._max.sortOrder ?? 0) + 10 } });
  redirect("/products?done=created");
}

/** この商品の販売をやめる／再開する（データは消さない） */
export async function setOnSale(formData: FormData): Promise<void> {
  await requireManager();
  const id = Number(formData.get("productId"));
  const onSale = formData.get("onSale") === "true";
  const product = Number.isInteger(id) ? await prisma.product.findUnique({ where: { id } }) : null;
  if (!product) redirect("/products");
  if (onSale && (await nameTaken(product.name, product.id))) redirect(`/products/${product.id}?error=dup`);
  await prisma.product.update({ where: { id: product.id }, data: { onSale } });
  redirect(onSale ? "/products?done=resumed" : "/products?done=stopped");
}

// ---------- Excel の取り込み（SCR-07） ----------

export type ImportPreview = {
  rows?: ImportRow[];
  /** 読み込めなかった行（Excel の行番号と理由） */
  errors?: { row: number; message: string }[];
  error?: string;
};

/** Excel ファイルを読み、取り込む内容を返す（まだ保存しない） */
export async function previewImport(_prev: ImportPreview, formData: FormData): Promise<ImportPreview> {
  await requireManager();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Excel ファイルを選んでください。" };
  if (file.size > 5 * 1024 * 1024) return { error: "ファイルが大きすぎます（5MB まで）。" };
  const parsed = await readProductWorkbook(Buffer.from(await file.arrayBuffer()));
  if (!parsed.ok) return { error: parsed.message };
  const names = parsed.rows.map((r) => r.value.name);
  const existing = await prisma.product.findMany({ where: { name: { in: names } }, select: { name: true } });
  const exists = new Set(existing.map((e) => e.name));
  return { rows: parsed.rows.map((r) => ({ ...r, exists: exists.has(r.value.name) })), errors: parsed.errors };
}

/** 確認した内容を登録する。同じ名前の商品は overwrite のときだけ上書きする */
export async function confirmImport(rowsJson: string, overwrite: boolean): Promise<{ ok: false; message: string } | never> {
  await requireManager();
  let rows: ProductInput[];
  try {
    const list = JSON.parse(rowsJson) as RawProductInput[];
    rows = [];
    for (const raw of list) {
      // 画面から戻ってきた値も、もう一度チェックする
      const v = validateProduct({ ...raw, price: String(raw.price), shelfLifeDays: String(raw.shelfLifeDays), allergenOther: raw.allergenOther ?? "" });
      if (!v.ok) return { ok: false, message: "取り込む内容が正しくありません。もう一度ファイルを選んでください。" };
      rows.push(v.value);
    }
  } catch {
    return { ok: false, message: "取り込む内容が正しくありません。もう一度ファイルを選んでください。" };
  }

  let created = 0;
  let updated = 0;
  await prisma.$transaction(async (tx) => {
    let sort = ((await tx.product.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0) + 10;
    for (const r of rows) {
      const same = await tx.product.findFirst({ where: { name: r.name }, orderBy: [{ onSale: "desc" }, { id: "asc" }] });
      if (same) {
        if (!overwrite) continue;
        await tx.product.update({ where: { id: same.id }, data: { ...r } });
        updated++;
      } else {
        await tx.product.create({ data: { ...r, sortOrder: sort } });
        sort += 10;
        created++;
      }
    }
  });
  redirect(`/products?done=imported&c=${created}&u=${updated}`);
}
