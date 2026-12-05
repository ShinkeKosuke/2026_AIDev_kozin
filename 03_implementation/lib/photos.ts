// 商品写真の保存（サーバー側だけで使う）。長い辺を 1,200px に縮めて JPEG で保存し、nginx が /uploads/ から配信する
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { PRODUCT_LIMITS } from "@/lib/rules/products";

const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "/data/uploads";
const PUBLIC_PREFIX = "/uploads/products/";

export type PhotoResult = { ok: true; path: string } | { ok: false };

/** 写真を確かめて保存する。JPEG・PNG 以外や 10MB をこえるもの、読めないものは使わない */
export async function saveProductPhoto(file: File): Promise<PhotoResult> {
  if (file.size === 0 || file.size > PRODUCT_LIMITS.photoMaxBytes) return { ok: false };
  try {
    const input = Buffer.from(await file.arrayBuffer());
    // 拡張子や申告された種類ではなく、中身で判定する
    const meta = await sharp(input).metadata();
    if (meta.format !== "jpeg" && meta.format !== "png") return { ok: false };
    const output = await sharp(input)
      .rotate() // スマホ写真の向きを直す
      .resize({ width: PRODUCT_LIMITS.photoLongSide, height: PRODUCT_LIMITS.photoLongSide, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    const dir = path.join(UPLOAD_DIR, "products");
    await mkdir(dir, { recursive: true });
    const name = `${randomUUID()}.jpg`;
    await writeFile(path.join(dir, name), output);
    return { ok: true, path: PUBLIC_PREFIX + name };
  } catch {
    return { ok: false };
  }
}

/** 差し替え前の写真を消す（自分で保存した場所のファイルだけ） */
export async function deleteProductPhoto(publicPath: string | null): Promise<void> {
  if (!publicPath || !publicPath.startsWith(PUBLIC_PREFIX)) return;
  const name = path.basename(publicPath);
  if (!/^[0-9a-f-]{36}\.jpg$/.test(name)) return;
  await unlink(path.join(UPLOAD_DIR, "products", name)).catch(() => undefined);
}
