// The attention widget's drawing: n tokens on a circle, every pair linked; the more tokens, the fainter each link.
export const CENTER = { cx: 160, cy: 150, r: 120 };

export function circlePoints(n, { cx, cy, r } = CENTER) {
  return [...Array(n)].map((_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), cy + r * Math.sin((i / n) * 2 * Math.PI - Math.PI / 2)]);
}

export function allPairs(n) {
  const pairs = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
  return pairs;
}

export const linkOpacity = (n) => Math.max(0.06, Math.min(0.9, 3 / n));
