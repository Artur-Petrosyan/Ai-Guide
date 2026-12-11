import { useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { formatNumber } from "../../../../shared/model/utils/formatNumber.js";
import { allPairs, circlePoints, linkOpacity } from "../utils/attentionGeometry.js";

const LABELS = {
  en: { tokens: "Tokens", n: "tokens", p: "pairwise links (n²)", s: "per token, split evenly", note: "An illustration of the idea, not the model’s formula: real attention is not split evenly." },
  ru: { tokens: "Токенов", n: "токенов", p: "пар связей (n²)", s: "на токен, если делить поровну", note: "Иллюстрация идеи, а не формула модели: реальное внимание распределяется неравномерно." },
};

// n tokens on a circle, every pair linked: why attention gets thinner as the context grows.
// Port of the [data-rot] widget from the context-window chapter.
export default function useAttentionWidget({ initial = 8, min = 2, max = 48 }) {
  const { lang } = useSettings();
  const [n, setN] = useState(initial);
  return {
    n,
    min,
    max,
    onCountChange: (value) => setN(Number(value)),
    points: circlePoints(n),
    pairs: allPairs(n),
    opacity: linkOpacity(n),
    dotRadius: n > 30 ? 3 : 5,
    stats: { tokens: formatNumber(n, lang), links: formatNumber(n * n, lang), share: `${(100 / n).toFixed(n > 20 ? 1 : 0)}%` },
    labels: LABELS[lang] || LABELS.en,
  };
}
