import { useState } from "react";
import { useSettings } from "../../app/settings.jsx";

// Prompt cache payback: N requests with one identical prefix. Prices per million tokens:
// base input, 5-minute write, 1-hour write, cache read — as in the handbook widget [data-cachecalc]
// (Claude pricing page, checked 2026-12-10).
export const CACHE_MODELS = [
  ["Claude Opus 5.5", [4, 5, 8, 0.2]],
  ["Claude Sonnet 5.5", [2, 2.5, 4, 0.1]],
  ["Claude Haiku 5.5 (≤100k)", [0.1, 0.125, 0.2, 0.01]],
  ["Claude Haiku 5.5 (>100k)", [0.5, 0.625, 1, 0.05]],
  ["Claude Fable 5.2", [8, 10, 16, 0.2]],
  ["Claude Sonnet 4.6", [3, 3.75, 6, 0.3]],
  ["Claude Haiku 4.5", [1, 1.25, 2, 0.1]],
];
const T = {
  en: {
    model: "Model", prefix: "Shared prefix, tokens", n: "Requests", plainBar: "no cache", cachedBar: "cached",
    plain: "prefix, no cache", cached: "prefix, cached", save: "difference", even: "pays off from request #",
    note: "Only the shared prefix is counted; all requests fall within the cache lifetime, and the prefix meets the model’s minimum. Questions and answers cost the same either way.",
  },
  ru: {
    model: "Модель", prefix: "Общий префикс, токенов", n: "Запросов", plainBar: "без кеша", cachedBar: "с кешем",
    plain: "префикс без кеша", cached: "префикс с кешем", save: "разница", even: "окупается с запроса №",
    note: "Считается только общий префикс; все запросы — в пределах жизни кеша, префикс не меньше минимума модели. Вопросы и ответы оплачиваются одинаково в обоих случаях.",
  },
};
const money = (v) => `$${v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v.toFixed(4)}`;

export function cacheMath([base, w5, w1, read], ttl, prefixTokens, requests) {
  const P = Math.max(0, Number(prefixTokens)) / 1e6;
  const N = Math.max(1, Math.round(Number(requests)));
  const write = ttl === "1h" ? w1 : w5;
  const plain = N * P * base;
  const cached = P * write + (N - 1) * P * read;
  const save = plain > 0 ? Math.round((1 - cached / plain) * 100) : 0;
  let k = 1;
  while (k < 1000 && P * write + (k - 1) * P * read >= k * P * base) k++;
  return { plain, cached, save, even: k < 1000 ? k : null };
}

export function CacheCalc() {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  const [model, setModel] = useState(0);
  const [ttl, setTtl] = useState("5m");
  const [prefix, setPrefix] = useState("20000");
  const [n, setN] = useState("10");
  const r = cacheMath(CACHE_MODELS[model][1], ttl, prefix, n);
  const top = Math.max(r.plain, r.cached) || 1;
  return (
    <div className="fig rot cachecalc" data-nosearch="">
      <div className="row">
        <label>{t.model}{" "}
          <select value={model} onChange={(e) => setModel(Number(e.target.value))} aria-label="model">
            {CACHE_MODELS.map(([name], i) => <option key={name} value={i}>{name}</option>)}
          </select>
        </label>
        <label>TTL{" "}
          <select value={ttl} onChange={(e) => setTtl(e.target.value)} aria-label="TTL">
            <option value="5m">5 min</option>
            <option value="1h">1 h</option>
          </select>
        </label>
      </div>
      <div className="row">
        <label>{t.prefix} <input type="number" min="0" step="1000" value={prefix} onChange={(e) => setPrefix(e.target.value)} /></label>
        <label>{t.n} <input type="number" min="1" max="10000" value={n} onChange={(e) => setN(e.target.value)} /></label>
      </div>
      <div className="bar"><span>{t.plainBar}</span><i style={{ width: `${(r.plain / top) * 100}%` }} /></div>
      <div className="bar c"><span>{t.cachedBar}</span><i style={{ width: `${(r.cached / top) * 100}%` }} /></div>
      <div className="stats">
        <div><b>{money(r.plain)}</b><span>{t.plain}</span></div>
        <div><b>{money(r.cached)}</b><span>{t.cached}</span></div>
        <div><b>{`${r.save > 0 ? "−" : "+"}${Math.abs(r.save)}%`}</b><span>{t.save}</span></div>
        <div><b>{r.even ?? "—"}</b><span>{t.even}</span></div>
      </div>
      <p className="note">{t.note}</p>
    </div>
  );
}
