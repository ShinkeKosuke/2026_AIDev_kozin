# -*- coding: utf-8 -*-
# 画面設計書（02_design/screens）を生成する。使い方（プロジェクトのフォルダで）：python3 02_design/tools/screen_docs/gen_docs.py 02_design/screens
import os, re, sys, html
sys.path.insert(0, os.path.dirname(__file__))
from screens_data import SCREENS, TRANSITIONS, DATA_ENTITIES, CANVAS_URL, UPDATED

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
BY_ID = {s["id"]: s for s in SCREENS}
def fname(s, ext): return f'{s["id"]}_{s["slug"]}.{ext}'
E = lambda t: html.escape(str(t), quote=True)

def link_ids_md(text):
    def r(m):
        s = BY_ID.get(m.group(0))
        return f'[{m.group(0)}]({fname(s, "md")})' if s else m.group(0)
    return re.sub(r"SCR-\d\d", r, text)

def link_ids_html(text):
    t = E(text)
    def r(m):
        s = BY_ID.get(m.group(0))
        return f'<a href="{fname(s, "html")}">{m.group(0)}</a>' if s else m.group(0)
    return re.sub(r"SCR-\d\d", r, t)

def md_table(head, rows, link=()):
    out = ["| " + " | ".join(head) + " |", "|" + "|".join(["---"] * len(head)) + "|"]
    for row in rows:
        cells = []
        for i, c in enumerate(row):
            c = str(c).replace("|", "／").replace("\n", " ") or "—"
            cells.append(link_ids_md(c) if i in link else c)
        out.append("| " + " | ".join(cells) + " |")
    return "\n".join(out)

def html_table(head, rows, link=()):
    h = "<table><thead><tr>" + "".join(f"<th>{E(x)}</th>" for x in head) + "</tr></thead><tbody>"
    for row in rows:
        h += "<tr>" + "".join(f"<td>{(link_ids_html(c) if i in link else E(c)) or '—'}</td>" for i, c in enumerate(row)) + "</tr>"
    return h + "</tbody></table>"

CSS = """
:root{--bg:#fbf8f3;--card:#fff;--text:#2f2a25;--muted:#6f655b;--accent:#a65a26;--accent-soft:#f6e7da;--step1:#4f7a40;--step1-soft:#e9f1e4;--step2:#3f6f9a;--step2-soft:#e4edf6;--line:#e8ded3;--warn:#a4462f;--warn-soft:#fbe9e4}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",Meiryo,sans-serif;line-height:1.75;font-size:15px}
a{color:var(--accent)}a:hover{color:#7a3f17}
.top{background:#fff;border-bottom:1px solid var(--line);padding:10px 24px;font-size:14px;display:flex;gap:16px;flex-wrap:wrap}
main{max-width:1040px;margin:0 auto;padding:24px 24px 64px}
h1{font-size:26px;margin:8px 0 4px}h1 .id{font-size:15px;color:var(--muted);display:block;font-weight:600}
h2{font-size:18px;margin:32px 0 10px;padding-left:10px;border-left:5px solid var(--step1)}
.meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin:16px 0}
.meta div{background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 12px}
.meta b{display:block;font-size:12px;color:var(--muted);font-weight:600}
.box{overflow-x:auto}
table{width:100%;border-collapse:collapse;background:#fff;font-size:14px}
th,td{border:1px solid var(--line);padding:7px 10px;text-align:left;vertical-align:top}
th{background:var(--step1-soft);white-space:nowrap}
ul,ol{padding-left:1.4em}li{margin:3px 0}
.s2 li{color:var(--step2)}
.note{background:var(--warn-soft);border:1px solid #efc7bb;border-radius:10px;padding:10px 14px}
.pager{display:flex;justify-content:space-between;margin-top:40px;font-size:14px;gap:12px}
.legend span{display:inline-block;margin-right:16px}
"""

def page(title, body):
    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<style>{CSS}</style>
</head>
<body>
<nav class="top" aria-label="設計書の移動"><a href="index.html">画面設計書の一覧</a><a href="screen_flow.html">画面遷移図</a><a href="{CANVAS_URL}">画面の紙芝居</a></nav>
<main>
{body}
</main>
</body>
</html>
"""

SECTIONS = ["目的", "使うタイミング", "関連する要件", "画面のレイアウト（上から順）", "表示項目", "入力項目",
            "操作と画面遷移", "処理・業務ルール", "メッセージ", "使うデータ", "権限", "STEP2 での拡張", "未決事項・補足"]

# ------------------------------------------------------------ 各画面
for idx, s in enumerate(SCREENS):
    prev = SCREENS[idx - 1] if idx > 0 else None
    nxt = SCREENS[idx + 1] if idx + 1 < len(SCREENS) else None
    # md
    md = [f"# {s['id']} {s['name']}　画面設計書", "",
          "[画面設計書の一覧](README.md) ／ [画面遷移図](screen_flow.md) ／ [画面の紙芝居](" + CANVAS_URL + ")", "",
          "| 項目 | 内容 |", "|---|---|",
          f"| 画面ID | {s['id']} |", f"| 画面名 | {s['name']} |", f"| 紙芝居の番号 | {s['board']} |",
          f"| 使う人 | {s['roles']} |", f"| 対象 | STEP1 |", f"| 更新日 | {UPDATED} |", ""]
    md += ["## 1. 目的", "", s["purpose"], "", "## 2. 使うタイミング", "", s["timing"], "",
           "## 3. 関連する要件", ""] + [f"- {r}" for r in s["reqs"]] + [""]
    md += ["## 4. 画面のレイアウト（上から順）", "", md_table(["区分", "内容"], s["layout"]), ""]
    md += ["## 5. 表示項目", "", md_table(["項目", "内容・データのもと", "備考"], s["display"]) if s["display"] else "なし", ""]
    md += ["## 6. 入力項目", "", md_table(["項目", "種類", "必須", "初期値", "入力チェック", "エラー時の文言"], s["inputs"]) if s["inputs"] else "なし（入力欄はない）", ""]
    md += ["## 7. 操作と画面遷移", "", md_table(["操作", "動作", "遷移先"], s["actions"], link=(2,)), ""]
    md += ["## 8. 処理・業務ルール", ""] + [f"{i+1}. {link_ids_md(r)}" for i, r in enumerate(s["rules"])] + [""]
    md += ["## 9. メッセージ", "", md_table(["場面", "表示する文言・動き"], s["messages"]), ""]
    md += ["## 10. 使うデータ", "", md_table(["データ", "読む／書く", "内容"], s["data"]), "",
           "データの全体は [画面設計書の一覧](README.md) の「データの一覧」を参照。", ""]
    md += ["## 11. 権限", ""] + [f"- {p}" for p in s["perms"]] + [""]
    md += ["## 12. STEP2 での拡張（今は作らない）", ""] + [f"- {p}" for p in s["step2"]] + [""]
    md += ["## 13. 未決事項・補足", ""] + ([f"- {p}" for p in s["open_items"]] if s["open_items"] else ["なし"]) + [""]
    pn = []
    if prev: pn.append(f"← [{prev['id']} {prev['name']}]({fname(prev,'md')})")
    if nxt: pn.append(f"[{nxt['id']} {nxt['name']}]({fname(nxt,'md')}) →")
    md += ["---", "", "　／　".join(pn), ""]
    open(os.path.join(OUT, fname(s, "md")), "w", encoding="utf-8").write("\n".join(md))

    # html
    b = [f"<h1><span class=\"id\">{E(s['id'])}・画面設計書</span>{E(s['name'])}</h1>",
         '<div class="meta">' + "".join(f"<div><b>{E(k)}</b>{E(v)}</div>" for k, v in
            [("画面ID", s["id"]), ("紙芝居の番号", s["board"]), ("使う人", s["roles"]), ("対象", "STEP1"), ("更新日", UPDATED)]) + "</div>"]
    b += [f"<h2>1. 目的</h2><p>{E(s['purpose'])}</p>", f"<h2>2. 使うタイミング</h2><p>{E(s['timing'])}</p>",
          "<h2>3. 関連する要件</h2><ul>" + "".join(f"<li>{E(r)}</li>" for r in s["reqs"]) + "</ul>",
          "<h2>4. 画面のレイアウト（上から順）</h2><div class=\"box\">" + html_table(["区分", "内容"], s["layout"]) + "</div>",
          "<h2>5. 表示項目</h2>" + ("<div class=\"box\">" + html_table(["項目", "内容・データのもと", "備考"], s["display"]) + "</div>" if s["display"] else "<p>なし</p>"),
          "<h2>6. 入力項目</h2>" + ("<div class=\"box\">" + html_table(["項目", "種類", "必須", "初期値", "入力チェック", "エラー時の文言"], s["inputs"]) + "</div>" if s["inputs"] else "<p>なし（入力欄はない）</p>"),
          "<h2>7. 操作と画面遷移</h2><div class=\"box\">" + html_table(["操作", "動作", "遷移先"], s["actions"], link=(2,)) + "</div>",
          "<h2>8. 処理・業務ルール</h2><ol>" + "".join(f"<li>{link_ids_html(r)}</li>" for r in s["rules"]) + "</ol>",
          "<h2>9. メッセージ</h2><div class=\"box\">" + html_table(["場面", "表示する文言・動き"], s["messages"]) + "</div>",
          "<h2>10. 使うデータ</h2><div class=\"box\">" + html_table(["データ", "読む／書く", "内容"], s["data"]) + "</div><p>データの全体は <a href=\"index.html#data\">画面設計書の一覧の「データの一覧」</a> を参照。</p>",
          "<h2>11. 権限</h2><ul>" + "".join(f"<li>{E(p)}</li>" for p in s["perms"]) + "</ul>",
          "<h2>12. STEP2 での拡張（今は作らない）</h2><ul class=\"s2\">" + "".join(f"<li>{E(p)}</li>" for p in s["step2"]) + "</ul>",
          "<h2>13. 未決事項・補足</h2>" + ("<div class=\"note\"><ul>" + "".join(f"<li>{E(p)}</li>" for p in s["open_items"]) + "</ul></div>" if s["open_items"] else "<p>なし</p>")]
    pg = '<nav class="pager" aria-label="前後の画面">'
    pg += f'<a href="{fname(prev,"html")}">← {E(prev["id"])} {E(prev["name"])}</a>' if prev else "<span></span>"
    pg += f'<a href="{fname(nxt,"html")}">{E(nxt["id"])} {E(nxt["name"])} →</a>' if nxt else "<span></span>"
    b.append(pg + "</nav>")
    open(os.path.join(OUT, fname(s, "html")), "w", encoding="utf-8").write(page(f"{s['id']} {s['name']} 画面設計書", "\n".join(b)))

# ------------------------------------------------------------ 一覧（README / index）
PERM = {"SCR-00": ("○", "○"), "SCR-01": ("○", "○（昨日の売上・利用者・設定は表示しない）"), "SCR-02": ("○", "○"),
        "SCR-03": ("○", "○"), "SCR-04": ("○", "○"), "SCR-05": ("○（確定のやり直しも可）", "○"), "SCR-06": ("○", "×"),
        "SCR-07": ("○", "△ 見るだけ"), "SCR-08": ("○", "×"), "SCR-09": ("○", "×"), "SCR-10": ("○", "×"), "SCR-11": ("○", "×")}
COMMON = [
 ("画面の大きさ", "スマホのブラウザで縦向きに使う（幅 360〜430px を基本）。パソコンでは中央に同じ幅で表示する。"),
 ("文字とボタン", "本文 15px 以上、ボタンや押せるところは 44px 以上。専門用語を使わず、やさしい日本語で書く。"),
 ("ヘッダー", "見出しと補足。前の画面に戻る画面は左上に「‹ もどる」。"),
 ("タブバー（画面の下）", "店長：ホーム／注文／売上／商品。スタッフ：ホーム／注文／商品。ログイン画面には出さない。"),
 ("色の使い方", "主な操作はオレンジ（#B4410A）、状態「準備完了」や「明日も販売」は青、「受付」や「廃棄」はオレンジのラベル。色だけで区別せず、文字でも出す。"),
 ("短いお知らせ", "保存や状態の変更のあとは、画面下に短く結果を出す。取り消せる操作には「元にもどす」を付ける。"),
 ("入力のエラー", "まちがえた欄を赤い枠にし、その下にどう直せばよいかを書く。"),
 ("通信できないとき", "「インターネットにつながっていません」と出し、入力中の数は端末に一時保存して消さない。"),
 ("日付", "日本時間で扱う。日付は「12月5日（土）」、短いときは「12/5」。"),
 ("定休日", "設定で持つ（初期値 水曜。SCR-11 で店長が変える）。前の営業日の計算や受け取り日の選択に使う。"),
]
md = ["# はなまる商店 STEP1 画面設計書　一覧", "", f"更新日：{UPDATED}　／　[画面遷移図](screen_flow.md)　／　[画面の紙芝居]({CANVAS_URL})", "",
      "CLAUDE.md の STEP1（今の業務のシステム化）の画面を、1画面1つの設計書にまとめたもの。各設計書には md 版と html 版がある（内容は同じ）。", "",
      "## 画面の一覧", "",
      md_table(["画面ID", "画面名", "紙芝居", "使う人", "設計書（md）", "設計書（html）"],
               [(s["id"], s["name"], s["board"], s["roles"], f"[{fname(s,'md')}]({fname(s,'md')})", f"[{fname(s,'html')}]({fname(s,'html')})") for s in SCREENS]), "",
      "## 役割ごとに使える画面", "",
      md_table(["画面", "店長", "スタッフ"], [(f"{s['id']} {s['name']}",) + PERM[s["id"]] for s in SCREENS], link=(0,)), "",
      "スタッフが使えない画面の URL を開いたときは「この画面は店長だけが使えます」と出してホームへ戻す。", "",
      "## 全画面共通のきまり", "", md_table(["項目", "内容"], COMMON), "",
      "## データの一覧", "", md_table(["データ名", "名前", "主な項目"], DATA_ENTITIES), "",
      "データの構造は STEP2 を見越して、注文に「窓口（店頭／電話／ネット）」を持たせ、注文の状態を増やせるようにしておく。", "",
      "## 設計書の直し方", "", "md と html は `02_design/tools/screen_docs/screens_data.py` から生成している。直すときは `screens_data.py` を直し、プロジェクトのフォルダで `python3 02_design/tools/screen_docs/gen_docs.py 02_design/screens` を実行する（md・html を手で直さない）。", ""]
open(os.path.join(OUT, "README.md"), "w", encoding="utf-8").write("\n".join(md))

b = ["<h1><span class=\"id\">はなまる商店 STEP1</span>画面設計書　一覧</h1>",
     f"<p>更新日：{UPDATED}。CLAUDE.md の STEP1（今の業務のシステム化）の画面を、1画面1つの設計書にまとめたもの。各設計書には md 版と html 版がある（内容は同じ）。</p>",
     "<h2>画面の一覧</h2><div class=\"box\"><table><thead><tr><th>画面ID</th><th>画面名</th><th>紙芝居</th><th>使う人</th><th>md 版</th></tr></thead><tbody>" +
     "".join(f"<tr><td>{E(s['id'])}</td><td><a href=\"{fname(s,'html')}\">{E(s['name'])}</a></td><td>{E(s['board'])}</td><td>{E(s['roles'])}</td><td><a href=\"{fname(s,'md')}\">{fname(s,'md')}</a></td></tr>" for s in SCREENS) +
     "</tbody></table></div>",
     "<h2>役割ごとに使える画面</h2><div class=\"box\">" + html_table(["画面", "店長", "スタッフ"], [(f"{s['id']} {s['name']}",) + PERM[s["id"]] for s in SCREENS], link=(0,)) + "</div>",
     "<p>スタッフが使えない画面の URL を開いたときは「この画面は店長だけが使えます」と出してホームへ戻す。</p>",
     "<h2>全画面共通のきまり</h2><div class=\"box\">" + html_table(["項目", "内容"], COMMON) + "</div>",
     "<h2 id=\"data\">データの一覧</h2><div class=\"box\">" + html_table(["データ名", "名前", "主な項目"], DATA_ENTITIES) + "</div>",
     "<p>データの構造は STEP2 を見越して、注文に「窓口（店頭／電話／ネット）」を持たせ、注文の状態を増やせるようにしておく。</p>"]
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(page("STEP1 画面設計書 一覧", "\n".join(b)))

# ------------------------------------------------------------ 画面遷移図
NODE = {"SCR-00": (20, 330), "SCR-01": (280, 330), "SCR-02": (580, 30), "SCR-05": (580, 130), "SCR-06": (580, 230),
        "SCR-04": (580, 330), "SCR-03": (580, 430), "SCR-09": (580, 530), "SCR-07": (580, 700),
        "SCR-10": (880, 650), "SCR-08": (880, 750), "SCR-11": (280, 530)}
W, H = 220, 58
MANAGER_ONLY = {"SCR-06", "SCR-08", "SCR-09", "SCR-10", "SCR-11"}
def R(i): x, y = NODE[i]; return x + W, y + H // 2
def L(i): x, y = NODE[i]; return x, y + H // 2
svg = ['<svg viewBox="0 0 1120 880" width="100%" role="img" aria-labelledby="flowtitle" style="max-width:1120px;background:#fff;border:1px solid #e8ded3;border-radius:12px">',
       '<title id="flowtitle">STEP1 の画面遷移図。ログインからホームへ進み、ホームから各作業の画面へ進む。</title>',
       '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#6f655b"/></marker></defs>']
def line(x1, y1, x2, y2, dash=False, label=None, lx=None, ly=None):
    d = ' stroke-dasharray="6 5"' if dash else ""
    svg.append(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#6f655b" stroke-width="1.6"{d} marker-end="url(#ah)"/>')
    if label:
        svg.append(f'<text x="{lx}" y="{ly}" font-size="12" fill="#4a3d33">{E(label)}</text>')
# 主な流れ
x1, y1 = R("SCR-00"); x2, y2 = L("SCR-01"); line(x1, y1, x2 - 2, y2, label="ログイン", lx=x1 + 4, ly=y1 - 8)
for t in ["SCR-02", "SCR-05", "SCR-06", "SCR-04", "SCR-03", "SCR-09"]:
    x1, y1 = R("SCR-01"); x2, y2 = L(t); line(x1, y1, x2 - 2, y2)
# 01 → 11（ホームの真下）
line(NODE["SCR-01"][0] + 110, NODE["SCR-01"][1] + H, NODE["SCR-11"][0] + 110, NODE["SCR-11"][1] - 2, label="設定（店長）", lx=NODE["SCR-01"][0] + 118, ly=NODE["SCR-01"][1] + H + 74)
# 縦の流れ（右列）
def vx(i, off): return NODE[i][0] + off
line(vx("SCR-05", 70), NODE["SCR-05"][1] + H, vx("SCR-06", 70), NODE["SCR-06"][1] - 2, label="確定（店長）", lx=vx("SCR-05", 78), ly=NODE["SCR-05"][1] + H + 26)
line(vx("SCR-04", 70), NODE["SCR-04"][1] + H, vx("SCR-03", 70), NODE["SCR-03"][1] - 2, label="登録・変更", lx=vx("SCR-04", 78), ly=NODE["SCR-04"][1] + H + 26)
line(vx("SCR-03", 160), NODE["SCR-03"][1], vx("SCR-04", 160), NODE["SCR-04"][1] + H + 2, dash=True, label="登録する", lx=vx("SCR-03", 166), ly=NODE["SCR-03"][1] - 14)
# 07 → 10 → 08、08 → 07（もどる）
x1, y1 = R("SCR-07"); line(x1, y1 - 8, L("SCR-10")[0] - 2, L("SCR-10")[1], label="追加・編集", lx=x1 + 4, ly=y1 - 34)
line(vx("SCR-10", 110), NODE["SCR-10"][1] + H, vx("SCR-08", 110), NODE["SCR-08"][1] - 2, label="投稿文をつくる", lx=vx("SCR-10", 118), ly=NODE["SCR-10"][1] + H + 25)
line(L("SCR-08")[0], L("SCR-08")[1], x1 + 2, y1 + 8, dash=True, label="もどる", lx=x1 + 6, ly=y1 + 46)
# ログアウト 09 → 00
x9, y9 = NODE["SCR-09"]; x0, y0 = NODE["SCR-00"]
svg.append(f'<path d="M{x9 + 40},{y9 + H} L{x9 + 40},{y9 + H + 40} L{x0 + 110},{y9 + H + 40} L{x0 + 110},{y0 + H + 2}" fill="none" stroke="#6f655b" stroke-width="1.6" stroke-dasharray="6 5" marker-end="url(#ah)"/>')
svg.append(f'<text x="{x0 + 120}" y="{y9 + H + 34}" font-size="12" fill="#4a3d33">ログアウト</text>')
# ノード
for i, (x, y) in NODE.items():
    s = BY_ID[i]; mo = i in MANAGER_ONLY
    fill = "#FFF4EC" if mo else "#FFFFFF"; stroke = "#B4410A" if mo else "#4f7a40"
    svg.append(f'<a href="{fname(s,"html")}"><rect x="{x}" y="{y}" width="{W}" height="{H}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="2"/>'
               f'<text x="{x + 14}" y="{y + 22}" font-size="12" fill="#6f655b">{E(i)}・{"紙芝居なし" if s["board"].startswith("—") else "紙芝居 " + E(s["board"])}</text>'
               f'<text x="{x + 14}" y="{y + 44}" font-size="15" font-weight="700" fill="#2f2a25">{E(s["name"])}</text></a>')
# タブバーの説明
svg.append('<rect x="20" y="660" width="500" height="150" rx="10" fill="#F4F0EA" stroke="#d9cbbe"/>')
for k, t in enumerate(["タブバー（画面の下・どの画面からでも移動）", "ホーム → SCR-01　注文 → SCR-04", "売上 → SCR-06（店長だけ）　商品 → SCR-07",
                       "ログインしていないときは、どの画面も SCR-00 へ"]):
    svg.append(f'<text x="36" y="{690 + k * 28}" font-size="{14 if k == 0 else 13}" font-weight="{700 if k == 0 else 400}" fill="#2f2a25">{E(t)}</text>')
svg.append('<line x1="520" y1="729" x2="578" y2="729" stroke="#6f655b" stroke-width="1.6" stroke-dasharray="2 4" marker-end="url(#ah)"/>')
svg.append("</svg>")

legend = ('<p class="legend"><span>緑の枠：店長・スタッフが使う画面</span><span>オレンジの枠：店長だけの画面</span>'
          '<span>実線：主な流れ</span><span>点線：確定後・もどる・ログアウト</span></p>'
          '<p>図の四角を押すと、その画面の設計書を開きます。「もどる」や確定後に戻る流れは、下の表にすべて載せています。</p>')
trows = [(f, a, t, {"main": "主な流れ", "back": "確定後・もどる", "tab": "タブ"}[k]) for f, a, t, k in TRANSITIONS]
b = ["<h1><span class=\"id\">はなまる商店 STEP1</span>画面遷移図</h1>", legend, "<div class=\"box\">" + "\n".join(svg) + "</div>",
     "<h2>遷移の一覧</h2><div class=\"box\">" + html_table(["遷移元", "操作", "遷移先", "種類"], trows, link=(0, 2)) + "</div>"]
open(os.path.join(OUT, "screen_flow.html"), "w", encoding="utf-8").write(page("STEP1 画面遷移図", "\n".join(b)))

mer = ["```mermaid", "flowchart LR"]
for s in SCREENS:
    n = s["id"].replace("-", "")
    mer.append(f'  {n}["{s["id"]}<br/>{s["name"]}"]')
for f, a, t, k in TRANSITIONS:
    if k == "tab" or not f.startswith("SCR"): continue
    arrow = "-->" if k == "main" else "-.->"
    mer.append(f'  {f.replace("-", "")} {arrow}|"{a}"| {t.replace("-", "")}')
mer += ["  classDef manager fill:#FFF4EC,stroke:#B4410A,stroke-width:2px",
        "  classDef both fill:#FFFFFF,stroke:#4f7a40,stroke-width:2px",
        "  class " + ",".join(i.replace("-", "") for i in sorted(MANAGER_ONLY)) + " manager",
        "  class " + ",".join(s["id"].replace("-", "") for s in SCREENS if s["id"] not in MANAGER_ONLY) + " both", "```"]
md = ["# はなまる商店 STEP1 画面遷移図", "", f"更新日：{UPDATED}　／　[画面設計書の一覧](README.md)　／　[画面の紙芝居]({CANVAS_URL})", "",
      "図は Mermaid で書いています（GitHub や VS Code のプレビューで図として表示されます）。html 版は [screen_flow.html](screen_flow.html)。", "",
      "- 緑の枠：店長・スタッフが使う画面　／　オレンジの枠：店長だけの画面",
      "- 実線：主な流れ　／　点線：確定後・もどる・ログアウト",
      "- タブバー（画面の下）から、どの画面でもホーム（SCR-01）・注文（SCR-04）・売上（SCR-06、店長だけ）・商品（SCR-07）へ移動できる",
      "- ログインしていないときは、どの画面を開いても SCR-00 ログインを表示する", ""] + mer + ["",
      "## 遷移の一覧", "", md_table(["遷移元", "操作", "遷移先", "種類"], trows, link=(0, 2)), ""]
open(os.path.join(OUT, "screen_flow.md"), "w", encoding="utf-8").write("\n".join(md))
print("ok", len(os.listdir(OUT)))
