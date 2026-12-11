import { useState } from "react";
import { useSettings } from "../../app/settings.jsx";
import { formatNumber } from "../blocks/Markup.jsx";

const T = {
  en: { tokens: "Tokens", n: "tokens", p: "pairwise links (n²)", s: "per token, split evenly", note: "An illustration of the idea, not the model’s formula: real attention is not split evenly." },
  ru: { tokens: "Токенов", n: "токенов", p: "пар связей (n²)", s: "на токен, если делить поровну", note: "Иллюстрация идеи, а не формула модели: реальное внимание распределяется неравномерно." },
};

// n tokens on a circle, every pair linked: why attention gets thinner as the context grows.
// Port of the [data-rot] widget from the context-window chapter.
export function AttentionWidget({ initial = 8, min = 2, max = 48 }) {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  const [n, setN] = useState(initial);
  const cx = 160, cy = 150, r = 120;
  const pts = [...Array(n)].map((_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), cy + r * Math.sin((i / n) * 2 * Math.PI - Math.PI / 2)]);
  const op = Math.max(0.06, Math.min(0.9, 3 / n));
  const lines = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) lines.push([i, j]);
  return (
    <div className="fig rot" data-nosearch="">
      <svg viewBox="0 0 320 300" aria-hidden="true">
        {lines.map(([i, j]) => (
          <line key={`${i}-${j}`} x1={pts[i][0]} y1={pts[i][1]} x2={pts[j][0]} y2={pts[j][1]} stroke="currentColor" strokeOpacity={op} strokeWidth="1" />
        ))}
        {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={n > 30 ? 3 : 5} className="cob" />)}
      </svg>
      <label>
        {t.tokens} <input type="range" min={min} max={max} value={n} onChange={(e) => setN(Number(e.target.value))} aria-label="tokens" />
      </label>
      <div className="stats">
        <div><b>{formatNumber(n, lang)}</b>{t.n}</div>
        <div><b>{formatNumber(n * n, lang)}</b>{t.p}</div>
        <div><b>{(100 / n).toFixed(n > 20 ? 1 : 0)}%</b>{t.s}</div>
      </div>
      <p className="note">{t.note}</p>
    </div>
  );
}
