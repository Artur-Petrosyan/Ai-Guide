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

export const money = (v) => `$${v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v.toFixed(4)}`;

// The cost of the prefix with and without the cache, the saving in %, and the request from which the cache pays off.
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
