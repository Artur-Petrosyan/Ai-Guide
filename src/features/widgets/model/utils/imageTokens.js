// Image token calculator: the resize rule from the Vision docs. A port of the reference implementation on
// platform.claude.com (vision-coordinates): the largest aspect-preserving size within the edge and visual-token
// limits, ties rounded to even. Same code as the handbook widget [data-imgcalc].
export const imgTokens = (w, h) => Math.ceil(w / 28) * Math.ceil(h / 28);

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

// The two tiers: [key, longest edge, visual token limit].
export const TIERS = [["std", 1568, 1568], ["hi", 2576, 4784]];

export const PRESETS = [
  ["1920x1080", "1920×1080"],
  ["3840x2160", "4K"],
  ["1000x1000", "1000×1000"],
  ["1075x1520", { ru: "скан A4", en: "A4 scan" }],
  ["934x1256", { ru: "prop7 из курса", en: "course prop7" }],
];

// One panel of the drawing: the image resized to scale k inside a 230×230 box at x0, and its 28×28 patch grid.
export function panelGeometry({ x0, size, k }) {
  const box = 230;
  const [a, b] = size;
  const rw = a * k, rh = b * k, x = x0 + (box - rw) / 2, y = 28 + (box - rh) / 2;
  const cols = Math.ceil(a / 28), rows = Math.ceil(b / 28), cell = 28 * k;
  const path = [];
  for (let i = 1; i < cols; i++) path.push(`M${(x + i * cell).toFixed(1)} ${y.toFixed(1)}v${rh.toFixed(1)}`);
  for (let j = 1; j < rows; j++) path.push(`M${x.toFixed(1)} ${(y + j * cell).toFixed(1)}h${rw.toFixed(1)}`);
  return { x0, x, y, rw, rh, grid: path.join(""), gridOpacity: cell < 3 ? ".18" : ".35" };
}
