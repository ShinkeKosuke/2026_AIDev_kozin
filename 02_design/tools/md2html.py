# -*- coding: utf-8 -*-
# docs の md（見出し・段落・表・箇条書き・番号付き・コード）を、同じ内容の html にする小さな変換スクリプト。
# 使い方（プロジェクトのフォルダで）：python3 02_design/tools/md2html.py 02_design/tech_proposal.md 02_design/tech_proposal.html
import sys, re, html
src, dst = sys.argv[1], sys.argv[2]
lines = open(src, encoding="utf-8").read().split("\n")
E = lambda t: html.escape(t, quote=True)

def inline(t):
    parts = re.split(r"(`[^`]+`)", t)
    out = []
    for p in parts:
        if p.startswith("`") and p.endswith("`") and len(p) > 1:
            out.append(f"<code>{E(p[1:-1])}</code>"); continue
        p = E(p)
        p = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", p)
        def link(m):
            href = m.group(2)
            if not href.startswith("http"):
                href = re.sub(r"README\.md$", "index.html", href)
                href = re.sub(r"\.md(#|$)", r".html\1", href)
            return f'<a href="{href}">{m.group(1)}</a>'
        p = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, p)
        out.append(p)
    return "".join(out)

body, i, title = [], 0, ""
while i < len(lines):
    l = lines[i]
    if l.startswith("```"):
        j = i + 1; buf = []
        while not lines[j].startswith("```"): buf.append(lines[j]); j += 1
        body.append("<pre><code>" + E("\n".join(buf)) + "</code></pre>"); i = j + 1; continue
    m = re.match(r"^(#{1,4}) (.*)", l)
    if m:
        n = len(m.group(1)); t = m.group(2)
        if n == 1: title = t
        body.append(f"<h{n}>{inline(t)}</h{n}>"); i += 1; continue
    if l.startswith("|"):
        rows = []
        while i < len(lines) and lines[i].startswith("|"): rows.append(lines[i]); i += 1
        cells = lambda r: [c.strip() for c in r.strip().strip("|").split("|")]
        h = "<div class=\"box\"><table><thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in cells(rows[0])) + "</tr></thead><tbody>"
        for r in rows[2:]: h += "<tr>" + "".join(f"<td>{inline(c)}</td>" for c in cells(r)) + "</tr>"
        body.append(h + "</tbody></table></div>"); continue
    if re.match(r"^(\s*)- ", l):
        items = []
        while i < len(lines) and re.match(r"^\s*- ", lines[i]):
            ind = len(lines[i]) - len(lines[i].lstrip()); items.append((ind, lines[i].strip()[2:])); i += 1
        h, depth = "<ul>", 0
        for k, (ind, t) in enumerate(items):
            d = ind // 2
            while depth < d: h += "<ul>"; depth += 1
            while depth > d: h += "</li></ul>"; depth -= 1
            if k and items[k-1][0] // 2 >= d: h += "</li>"
            h += f"<li>{inline(t)}"
        while depth > 0: h += "</li></ul>"; depth -= 1
        body.append(h + "</li></ul>"); continue
    if re.match(r"^\d+\. ", l):
        h = "<ol>"
        while i < len(lines) and re.match(r"^\d+\. ", lines[i]):
            h += f"<li>{inline(re.sub(r'^\d+\. ', '', lines[i]))}</li>"; i += 1
        body.append(h + "</ol>"); continue
    if l.strip() == "": i += 1; continue
    buf = []
    while i < len(lines) and lines[i].strip() and not re.match(r"^(#|\||```|\s*- |\d+\. )", lines[i]): buf.append(lines[i]); i += 1
    body.append("<p>" + inline(" ".join(buf)) + "</p>")

CSS = """:root{--bg:#fbf8f3;--text:#2f2a25;--muted:#6f655b;--accent:#a65a26;--step1:#4f7a40;--step1-soft:#e9f1e4;--line:#e8ded3}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",Meiryo,sans-serif;line-height:1.75;font-size:15px}
main{max-width:1040px;margin:0 auto;padding:24px 24px 64px}a{color:var(--accent)}
h1{font-size:26px;margin:8px 0}h2{font-size:19px;margin:36px 0 10px;padding-left:10px;border-left:5px solid var(--step1)}h3{font-size:16px;margin:24px 0 6px;color:var(--step1)}
.box{overflow-x:auto}table{width:100%;border-collapse:collapse;background:#fff;font-size:14px;margin:8px 0}
th,td{border:1px solid var(--line);padding:7px 10px;text-align:left;vertical-align:top}th{background:var(--step1-soft);white-space:nowrap}
code{background:#f1ebe3;border-radius:4px;padding:1px 5px;font-size:13px}pre{background:#2f2a25;color:#f6efe6;border-radius:10px;padding:14px 16px;overflow-x:auto;line-height:1.6}
pre code{background:none;padding:0;color:inherit}ul,ol{padding-left:1.4em}li{margin:3px 0}"""
out = f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(title)}</title>
<style>{CSS}</style>
</head>
<body>
<main>
{chr(10).join(body)}
</main>
</body>
</html>
"""
open(dst, "w", encoding="utf-8").write(out)
print("ok", dst)
