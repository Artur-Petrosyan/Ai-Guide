import { useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { CACHE_MODELS, cacheMath, money } from "../utils/cacheMath.js";

const LABELS = {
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

// The cache calculator's inputs and what they cost.
export default function useCacheCalc() {
  const { lang } = useSettings();
  const [model, setModel] = useState(0);
  const [ttl, setTtl] = useState("5m");
  const [prefix, setPrefix] = useState("20000");
  const [requests, setRequests] = useState("10");
  const r = cacheMath(CACHE_MODELS[model][1], ttl, prefix, requests);
  const top = Math.max(r.plain, r.cached) || 1;
  return {
    models: CACHE_MODELS.map(([name]) => name),
    model,
    onModelChange: (value) => setModel(Number(value)),
    ttl,
    onTtlChange: setTtl,
    prefix,
    onPrefixChange: setPrefix,
    requests,
    onRequestsChange: setRequests,
    bars: { plain: `${(r.plain / top) * 100}%`, cached: `${(r.cached / top) * 100}%` },
    stats: { plain: money(r.plain), cached: money(r.cached), save: `${r.save > 0 ? "−" : "+"}${Math.abs(r.save)}%`, even: r.even ?? "—" },
    labels: LABELS[lang] || LABELS.en,
  };
}
