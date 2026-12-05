// 画面上部のヘッダー（全画面共通）
import Link from "next/link";

type Props = {
  title: string;
  sub?: React.ReactNode;
  /** 「‹ もどる」の行き先。なければ表示しない */
  backHref?: string;
  /** 「‹ もどる」を押したときに確認を出すフォーム用のボタン（クライアント側で差し替える場合） */
  backSlot?: React.ReactNode;
  /** 右上に出すリンクなど */
  right?: React.ReactNode;
};

export function AppHeader({ title, sub, backHref, backSlot, right }: Props) {
  return (
    <header className="app-header">
      {(backHref || backSlot || right) && (
        <div className="app-header-top">
          {backSlot ?? (backHref ? <Link href={backHref} className="back-link">‹ もどる</Link> : <span />)}
          {right}
        </div>
      )}
      <h1>{title}</h1>
      {sub && <p className="app-header-sub">{sub}</p>}
    </header>
  );
}
