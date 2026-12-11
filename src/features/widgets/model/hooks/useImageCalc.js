import { useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { formatNumber } from "../../../../shared/model/utils/formatNumber.js";
import { PRESETS, TIERS, imgTokens, panelGeometry, resized } from "../utils/imageTokens.js";

const LABELS = {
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

// The image calculator: width, height and price in; tokens for both tiers, the resized sizes and the cost out.
export default function useImageCalc() {
  const { lang } = useSettings();
  const labels = LABELS[lang] || LABELS.en;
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
      out[`${k}size`] = s[0] === W && s[1] === H ? labels.same : `${labels.to}${s[0]}×${s[1]}`;
      if (k === "hi") out.cost = `$${((imgTokens(s[0], s[1]) * Number(price || 0)) / 1000).toFixed(2)}`;
    });
  }
  const panels = bad ? [] : TIERS.map(([k], i) => ({
    key: k,
    ...panelGeometry({ x0: i * 270 + 10, size: sizes[i], k: scale }),
    title: `${i ? "high-res · " : labels.stdTag}${Math.ceil(sizes[i][0] / 28)}×${Math.ceil(sizes[i][1] / 28)}`,
  }));
  return {
    big,
    panels,
    width: w,
    height: h,
    price,
    onWidthChange: setW,
    onHeightChange: setH,
    onPriceChange: setPrice,
    presets: PRESETS.map(([size, label]) => ({ size, label: typeof label === "string" ? label : label[lang] || label.en })),
    onPreset: (size) => {
      const [a, b] = size.split("x");
      setW(a);
      setH(b);
    },
    stats: bad ? { std: "—", stdSize: "", hi: "—", hiSize: "", cost: "—" } : { std: out.std, stdSize: out.stdsize, hi: out.hi, hiSize: out.hisize, cost: out.cost },
    labels,
  };
}
