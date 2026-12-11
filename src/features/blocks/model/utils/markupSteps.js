import { formatNumber } from "../../../../shared/model/utils/formatNumber.js";

// The step rules of a markup tree inside a Player (the earlier handbook's agents/assets/guide.js):
//   data-from / data-to — hidden (class "off") outside the step range
//   data-lit / data-dim — "2,4-6": highlighted / struck through on those steps
//   .ctx[data-scale] > i[data-w] — context-bar segment, width = tokens / scale while visible
//   [data-sum-of="id"] — shows the sum of visible segments of the bar with that id

// "2,4-6" → [2, 4, 5, 6]
export function stepList(value) {
  return String(value || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .flatMap((x) => {
      const m = x.match(/^(\d+)-(\d+)$/);
      if (!m) return [Number(x)];
      const out = [];
      for (let i = Number(m[1]); i <= Number(m[2]); i++) out.push(i);
      return out;
    });
}

export const isOff = (attrs, step) =>
  step != null && (attrs["data-from"] != null || attrs["data-to"] != null)
    ? step < Number(attrs["data-from"] || 1) || step > Number(attrs["data-to"] || 1e9)
    : false;

// How a node looks at a step: hidden, highlighted, struck through.
export function stepState(attrs, step) {
  return {
    off: isOff(attrs, step),
    lit: attrs["data-lit"] != null && stepList(attrs["data-lit"]).includes(step),
    dim: attrs["data-dim"] != null && stepList(attrs["data-dim"]).includes(step),
  };
}

const classesOf = (attrs) => String(attrs.class || "").split(/\s+/).filter(Boolean);

// Sum of visible segments for every bar with an id, at a given step (same rule as guide.js).
export function barSums(nodes, step) {
  const sums = {};
  const walk = (n, bar) => {
    if (!n || typeof n === "string") return;
    const a = n.a || {};
    const isBar = classesOf(a).includes("ctx");
    const here = isBar && a.id ? a.id : bar;
    if (isBar && a.id) sums[a.id] ??= 0;
    if (n.t === "i" && a["data-w"] != null && here && !isOff(a, step)) sums[here] += Number(a["data-w"]);
    for (const c of n.c || []) walk(c, here);
  };
  for (const n of [].concat(nodes)) walk(n, null);
  return sums;
}

// The sums as the reader sees them: "4,200" / "4 200".
export function formattedBarSums(nodes, step, lang) {
  return Object.fromEntries(Object.entries(barSums(nodes, step)).map(([id, sum]) => [id, formatNumber(sum, lang)]));
}
