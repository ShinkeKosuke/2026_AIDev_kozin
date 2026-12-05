"use client";
// SCR-10 商品の登録・変更：入力フォーム
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ALLERGENS } from "@/lib/allergens";
import { PRODUCT_LIMITS } from "@/lib/rules/products";
import { saveProduct, setOnSale, type ProductFormState } from "./actions";

export type ProductFormValues = {
  name: string;
  price: string;
  shelfLifeDays: string;
  allergens: string[];
  allergenOther: string;
  ingredients: string;
  content: string;
  storage: string;
  onlineTarget: boolean;
};

type Props = {
  product?: { id: number; onSale: boolean; stock: number; photoPath: string | null };
  initial: ProductFormValues;
  topError?: string | null;
};

export function ProductForm({ product, initial, topError }: Props) {
  const router = useRouter();
  const editing = product !== undefined;
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProduct, {});
  const [v, setV] = useState<ProductFormValues>(initial);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoChanged, setPhotoChanged] = useState(false);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const backRef = useRef<HTMLDialogElement>(null);
  const stopRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const dirty = photoChanged || removePhoto || JSON.stringify(v) !== JSON.stringify(initial);
  const err = { ...state.fieldErrors, ...(photoError ? { photo: photoError } : {}) };
  const shownPhoto = preview ?? (removePhoto ? null : product?.photoPath ?? null);

  function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    setPhotoError(null);
    if (!f) return;
    if (!["image/jpeg", "image/png"].includes(f.type) || f.size > PRODUCT_LIMITS.photoMaxBytes) {
      setPhotoError("この写真は使えません（10MBまでのJPEGかPNG）");
      e.target.value = "";
      return;
    }
    setPreview(URL.createObjectURL(f));
    setPhotoChanged(true);
    setRemovePhoto(false);
  }

  function text(field: keyof ProductFormValues, label: string, opts: { max: number; placeholder?: string; inputMode?: "numeric"; multiline?: boolean; required?: boolean }) {
    const e = err[field as keyof typeof err];
    const common = {
      id: field,
      name: field,
      className: `input${opts.multiline ? " textarea" : ""}${e ? " invalid" : ""}`,
      value: v[field] as string,
      placeholder: opts.placeholder,
      "aria-invalid": e ? true : undefined,
      "aria-describedby": e ? `${field}-err` : undefined,
      onChange: (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [field]: ev.target.value }),
    };
    return (
      <div className="field">
        <label htmlFor={field}>
          {label}
          {opts.required === false && <span className="muted small">（なくてもOK）</span>}
        </label>
        {opts.multiline ? <textarea {...common} rows={3} maxLength={opts.max} /> : <input {...common} maxLength={opts.max} inputMode={opts.inputMode} autoComplete="off" />}
        {e && (
          <p id={`${field}-err`} className="field-error">
            {e}
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <AppHeader
        title={editing ? "商品の変更" : "商品の登録"}
        sub={editing ? initial.name : "新しい商品"}
        backSlot={
          <button type="button" className="back-link" onClick={() => (dirty ? backRef.current?.showModal() : router.push("/products"))}>
            ‹ もどる
          </button>
        }
        right={
          editing && product.onSale ? (
            <Link href={`/products/${product.id}/instagram`} className="header-link">
              投稿文をつくる ›
            </Link>
          ) : undefined
        }
      />
      <main className="app-main">
        {(topError || state.error) && (
          <p className="alert" role="alert">
            {topError ?? state.error}
          </p>
        )}
        {editing && !product.onSale && <p className="note">この商品は販売をやめています。製造数・閉店後・注文の一覧には出ません。</p>}

        <form action={action} className="stack">
          {editing && <input type="hidden" name="productId" value={product.id} />}

          <section className="form-section">
            <div className="photo-box">
              {shownPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shownPhoto} alt={`${v.name || "商品"}の写真`} className="photo-preview" />
              ) : (
                <span className="photo-empty">写真なし</span>
              )}
              <div className="stack-sm">
                <label className="btn-secondary btn-file">
                  {shownPhoto ? "写真を変える" : "＋ 写真"}
                  <input ref={fileRef} type="file" name="photo" accept="image/jpeg,image/png" className="visually-hidden" onChange={onPhoto} />
                </label>
                {shownPhoto && (
                  <button
                    type="button"
                    className="btn-text"
                    onClick={() => {
                      if (fileRef.current) fileRef.current.value = "";
                      setPreview(null);
                      setPhotoChanged(false);
                      setRemovePhoto(Boolean(product?.photoPath));
                    }}
                  >
                    写真をはずす
                  </button>
                )}
                <input type="hidden" name="removePhoto" value={removePhoto ? "on" : ""} />
              </div>
            </div>
            {err.photo && <p className="field-error">{err.photo}</p>}
            <p className="muted small">JPEG か PNG、10MB まで。保存するときに小さくします。</p>
            {text("name", "商品名", { max: PRODUCT_LIMITS.nameMax, placeholder: "例：マドレーヌ" })}
            {text("price", "価格（税込・円）", { max: 6, inputMode: "numeric", placeholder: "例：200" })}
          </section>

          <section className="form-section emphasis-box">
            {text("shelfLifeDays", "賞味期限：製造日から何日か", { max: 3, inputMode: "numeric", placeholder: "例：3" })}
            <p className="small">閉店後の残りは、入力日が期限内なら「明日も販売」、期限切れなら自動で「廃棄」にします。</p>
            {editing && <p className="muted small">日数を変えても、すでに作った分の期限日は変わりません。</p>}
          </section>

          <section className="form-section">
            <fieldset className="fieldset">
              <legend className="field-label">アレルゲン（含むものに印）</legend>
              <div className="allergen-grid">
                {ALLERGENS.map((a) => (
                  <label key={a.code} className="check allergen-check">
                    <input
                      type="checkbox"
                      name="allergens"
                      value={a.code}
                      checked={v.allergens.includes(a.code)}
                      onChange={(e) =>
                        setV({ ...v, allergens: e.target.checked ? [...v.allergens, a.code] : v.allergens.filter((c) => c !== a.code) })
                      }
                    />
                    {a.label}
                  </label>
                ))}
              </div>
            </fieldset>
            {text("allergenOther", "アレルゲン（ほか）", { max: PRODUCT_LIMITS.allergenOtherMax, placeholder: "例：アーモンド", required: false })}
          </section>

          <section className="form-section">
            {text("ingredients", "原材料", { max: PRODUCT_LIMITS.ingredientsMax, multiline: true, placeholder: "例：小麦粉、バター、砂糖、卵" })}
            {text("content", "内容量", { max: PRODUCT_LIMITS.contentMax, placeholder: "例：1個、5枚入り" })}
            {text("storage", "保存方法", { max: PRODUCT_LIMITS.storageMax, placeholder: "例：常温・直射日光と高温多湿を避ける" })}
          </section>

          <label className="check">
            <input type="checkbox" name="onlineTarget" checked={v.onlineTarget} onChange={(e) => setV({ ...v, onlineTarget: e.target.checked })} />
            ネット出品の対象にする（STEP2 で使います）
          </label>

          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "保存しています…" : editing ? "変更を保存する" : "登録する"}
          </button>
        </form>

        {editing &&
          (product.onSale ? (
            <button type="button" className="btn-text btn-danger-text" onClick={() => stopRef.current?.showModal()}>
              この商品の販売をやめる
            </button>
          ) : (
            <form action={setOnSale} className="stack-sm">
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="onSale" value="true" />
              <button type="submit" className="btn-secondary">
                販売を再開する
              </button>
            </form>
          ))}
      </main>

      <dialog ref={backRef} className="dialog">
        <p>入れた内容が消えますが、もどりますか？</p>
        <div className="dialog-actions">
          <button type="button" className="btn-secondary" onClick={() => backRef.current?.close()}>
            このまま入力する
          </button>
          <button type="button" className="btn-primary" onClick={() => router.push("/products")}>
            もどる
          </button>
        </div>
      </dialog>

      {editing && product.onSale && (
        <dialog ref={stopRef} className="dialog">
          <p>
            「{initial.name}」の販売をやめますか？
            {product.stock > 0 && ` 在庫が${product.stock}個残っています。`}
          </p>
          <p className="muted small">データは消しません。あとで販売を再開できます。</p>
          <form action={setOnSale} className="dialog-actions">
            <input type="hidden" name="productId" value={product.id} />
            <input type="hidden" name="onSale" value="false" />
            <button type="button" className="btn-secondary" onClick={() => stopRef.current?.close()}>
              やめない
            </button>
            <button type="submit" className="btn-primary btn-danger">
              販売をやめる
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
