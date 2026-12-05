// SCR-06 日ごとの売上の棒グラフ（SVG）。1系列なので凡例は出さず、見出しで名前を示す。
// 色：今日 #B4410A（濃い）／ほかの日 #E0905F（薄い）。薄い色は背景とのコントラストが低いため、数字の表示と表を必ず付ける。
import { formatShortDate, WEEKDAYS, weekdayOf } from "@/lib/date";
import type { DayPoint } from "@/lib/rules/sales";

const W = 360;
const H = 180;
const TOP = 22;
const BOTTOM = 34;
const BAR_MAX = 24;

function yen(n: number) {
  return `${n.toLocaleString("ja-JP")}円`;
}

/** 棒の上の数字：1万以上は「5.5万」のように短くする */
function shortYen(n: number) {
  return n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}万` : n.toLocaleString("ja-JP");
}

export function SalesChart({ points, today, mode }: { points: DayPoint[]; today: string; mode: "week" | "month" }) {
  const max = Math.max(1, ...points.map((p) => p.amount));
  const band = W / points.length;
  const barW = Math.min(BAR_MAX, Math.max(4, band - 2));
  const plotH = H - TOP - BOTTOM;
  const base = H - BOTTOM;
  const labelEvery = mode === "week" ? 1 : 5;

  return (
    <figure className="chart">
      <figcaption className="section-title">{mode === "week" ? "曜日ごとの売上" : "日ごとの売上"}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${mode === "week" ? "曜日ごと" : "日ごと"}の売上の棒グラフ。数字は下の表でも見られます。`}>
        <line x1={0} x2={W} y1={base} y2={base} stroke="#d9cbbe" strokeWidth={1} />
        {points.map((p, i) => {
          const cx = band * i + band / 2;
          const h = p.amount > 0 ? Math.max(2, (p.amount / max) * plotH) : 0;
          const isToday = p.date === today;
          const r = Math.min(4, barW / 2, h);
          const x = cx - barW / 2;
          const y = base - h;
          // 上の角だけ丸め、下（基準線側）は四角にする
          const d = h > 0 ? `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${base} Z` : "";
          const wd = WEEKDAYS[weekdayOf(p.date)];
          const showDateLabel = mode === "week" || i % labelEvery === 0 || isToday;
          const showValue = mode === "week" ? p.amount > 0 : isToday && p.amount > 0;
          return (
            <g key={p.date}>
              <title>{`${formatShortDate(p.date)}（${wd}）${p.closed ? " 定休日" : ""}：${p.hasRecord ? yen(p.amount) : "記録なし"}`}</title>
              {/* 押しやすいように、棒より広い透明の当たり判定 */}
              <rect x={band * i} y={TOP} width={band} height={plotH + BOTTOM} fill="transparent" />
              {d && <path d={d} fill={isToday ? "#B4410A" : "#E0905F"} />}
              {showValue && (
                <text x={cx} y={y - 6} textAnchor="middle" fontSize={11} fill="#2a211b" fontWeight={isToday ? 700 : 500}>
                  {shortYen(p.amount)}
                </text>
              )}
              {p.closed && !p.hasRecord && mode === "week" && (
                <text x={cx} y={base - 6} textAnchor="middle" fontSize={11} fill="#6b5d52">
                  定休
                </text>
              )}
              {showDateLabel && (
                <text x={cx} y={base + 15} textAnchor="middle" fontSize={11} fill={isToday ? "#2a211b" : "#6b5d52"} fontWeight={isToday ? 700 : 500}>
                  {mode === "week" ? wd : formatShortDate(p.date)}
                </text>
              )}
              {mode === "week" && (
                <text x={cx} y={base + 29} textAnchor="middle" fontSize={10} fill="#6b5d52">
                  {formatShortDate(p.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <details className="chart-table">
        <summary>数字で見る</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">日付</th>
              <th scope="col">売上</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.date}>
                <td>
                  {formatShortDate(p.date)}（{WEEKDAYS[weekdayOf(p.date)]}）
                </td>
                <td>{p.closed && !p.hasRecord ? "定休" : p.hasRecord ? yen(p.amount) : "記録なし"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
