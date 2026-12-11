import { useState } from "react";
import { useSettings } from "../../app/settings.jsx";
import { formatNumber } from "../blocks/Markup.jsx";

// Image token calculator: the resize rule from the Vision docs. A port of the reference implementation on
// platform.claude.com (vision-coordinates): the largest aspect-preserving size within the edge and visual-token
// limits, ties rounded to even. Same code as the handbook widget [data-imgcalc].
const imgTokens = (w, h) => Math.ceil(w / 28) * Math.ceil(h / 28);
function roundEven(v) {
  const f = Math.floor(v);
  if (v - f !== 0.5) return Math.round(v);
  return f % 2 === 0 ? f : f + 1;
}
export function resized(w, h, edge, max) {
  const fits = (a, b) => Math.ceil(a / 28) * 28 <= edge && Math.ceil(b / 28) * 28 <= edge && imgTokens(a, b) <= max;
  if (fits(w, h)) return [w, h];
  if (h > w) {
    const [b, a] = resized(h, w, edge, max);
    return [a, b];
  }
  const ar = w / h;
  let lo = 1, hi = w;
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid, Math.max(roundEven(mid / ar), 1))) lo = mid;
    else hi = mid;
  }
  return [lo, Math.max(roundEven(lo / ar), 1)];
}
export { imgTokens };

const TIERS = [["std", 1568, 1568], ["hi", 2576, 4784]];
const PRESETS = [
  ["1920x1080", "1920×1080"],
  ["3840x2160", "4K"],
  ["1000x1000", "1000×1000"],
  ["1075x1520", { ru: "скан A4", en: "A4 scan" }],
  ["934x1256", { ru: "prop7 из курса", en: "course prop7" }],
];
const T = {
  en: {
    w: "Width, px", h: "Height, px", std: "tokens, standard", hi: "tokens, high-res",
    cost1: "per 1000 such images, high-res, at $", cost2: " per million input",
    same: "not resized", to: "resized to ", stdTag: "standard · ",
    warn: "Over 8000 px on a side: the API rejects such an image.",
    note: "Computed with the reference code from “Coordinates and bounding boxes”. The grid shows 28×28 patches. $4 per million input is Claude Opus 5.5’s price from the Vision page example (2026-12-10); current prices are at claude.com/pricing.",
  },
  ru: {
    w: "Ширина, px", h: "Высота, px", std: "токенов, стандарт", hi: "токенов, high-res",
    cost1: "за 1000 таких картинок, high-res, при цене $", cost2: " за 1 млн входных",
    same: "без сжатия", to: "сжата до ", stdTag: "стандарт · ",
    warn: "Больше 8000 px по стороне: такую картинку API отклонит.",
    note: "Расчёт — по эталонному коду со страницы «Coordinates and bounding boxes». Сетка — патчи 28×28. $4 за 1 млн входных — цена Claude Opus 5.5 из примера на странице Vision (10.12.2026); актуальные цены — на claude.com/pricing.",
  },
};

function Panel({ x0, size, k, title }) {
  const box = 230;
  const [a, b] = size;
  const rw = a * k, rh = b * k, x = x0 + (box - rw) / 2, y = 28 + (box - rh) / 2;
  const cols = Math.ceil(a / 28), rows = Math.ceil(b / 28), cell = 28 * k;
  const path = [];
  for (let i = 1; i < cols; i++) path.push(`M${(x + i * cell).toFixed(1)} ${y.toFixed(1)}v${rh.toFixed(1)}`);
  for (let j = 1; j < rows; j++) path.push(`M${x.toFixed(1)} ${(y + j * cell).toFixed(1)}h${rw.toFixed(1)}`);
  return (
    <g>
      <rect x={x} y={y} width={rw} height={rh} className="soft" />
      <path d={path.join("")} stroke="currentColor" strokeOpacity={cell < 3 ? ".18" : ".35"} strokeWidth=".6" fill="none" />
      <rect x={x} y={y} width={rw} height={rh} fill="none" stroke="var(--cob)" strokeWidth="1.5" />
      <text x={x0} y={14} className="s">{title}</text>
    </g>
  );
}

export function ImageCalc() {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  const [w, setW] = useState("1920");
  const [h, setH] = useState("1080");
  const [price, setPrice] = useState("4");
  const W = Math.round(Number(w)), H = Math.round(Number(h));
  const bad = !(W >= 1 && H >= 1);
  const big = !bad && (W > 8000 || H > 8000);
  const sizes = bad ? [] : TIERS.map(([, edge, max]) => resized(W, H, edge, max));
  const scale = bad ? 1 : 230 / Math.max(...sizes.map(([a, b]) => Math.max(a, b)));
  const out = {};
  if (!bad) {
    TIERS.forEach(([k], i) => {
      const s = sizes[i];
      out[k] = formatNumber(imgTokens(s[0], s[1]), lang);
      out[`${k}size`] = s[0] === W && s[1] === H ? t.same : `${t.to}${s[0]}×${s[1]}`;
      if (k === "hi") out.cost = `$${((imgTokens(s[0], s[1]) * Number(price || 0)) / 1000).toFixed(2)}`;
    });
  }
  return (
    <div className={`fig rot imgcalc${big ? " big" : ""}`} data-nosearch="">
      <svg viewBox="0 0 520 270" aria-hidden="true">
        {!bad && TIERS.map(([k], i) => (
          <Panel key={k} x0={i * 270 + 10} size={sizes[i]} k={scale} title={`${i ? "high-res · " : t.stdTag}${Math.ceil(sizes[i][0] / 28)}×${Math.ceil(sizes[i][1] / 28)}`} />
        ))}
      </svg>
      <div className="row">
        <label>{t.w} <input type="number" min="1" max="20000" value={w} onChange={(e) => setW(e.target.value)} /></label>
        <label>{t.h} <input type="number" min="1" max="20000" value={h} onChange={(e) => setH(e.target.value)} /></label>
      </div>
      <div className="presets">
        {PRESETS.map(([size, label]) => (
          <button key={size} type="button" onClick={() => { const [a, b] = size.split("x"); setW(a); setH(b); }}>
            {typeof label === "string" ? label : label[lang] || label.en}
          </button>
        ))}
      </div>
      <div className="stats">
        <div><b>{bad ? "—" : out.std}</b><span>{t.std}</span> · <span>{bad ? "" : out.stdsize}</span></div>
        <div><b>{bad ? "—" : out.hi}</b><span>{t.hi}</span> · <span>{bad ? "" : out.hisize}</span></div>
        <div>
          <b>{bad ? "—" : out.cost}</b><span>{t.cost1}</span>
          <input type="number" min="0" step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="price per million input tokens" style={{ width: "4.5em" }} />
          <span>{t.cost2}</span>
        </div>
      </div>
      {big && <p className="warn">{t.warn}</p>}
      <p className="note">{t.note}</p>
    </div>
  );
}
