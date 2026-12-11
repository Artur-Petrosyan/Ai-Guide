import { Fragment, createElement } from "react";

// Renders a markup tree: a string, or { t: tag, a: { html attributes }, c: [children] }.
// Lesson figures and player stages are stored this way (converted from the earlier handbooks), so the same
// drawing serves both languages: nodes with a lang attribute render only for the current language.
//
// Inside a Player the tree also follows the handbook's step rules (agents/assets/guide.js):
//   data-from / data-to — hidden (class "off") outside the step range
//   data-lit / data-dim — "2,4-6": highlighted / struck through on those steps
//   .ctx[data-scale] > i[data-w] — context-bar segment, width = tokens / scale while visible
//   [data-sum-of="id"] — shows the sum of visible segments of the bar with that id
// Outside the step rules: [data-code="py|js"] and <only-code data-code> render only for the reader's code language,
// and links to /learn/… navigate inside the site.

export function stepList(v) {
  return String(v || "")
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

export const isOff = (a, step) =>
  step != null && (a["data-from"] != null || a["data-to"] != null)
    ? step < Number(a["data-from"] || 1) || step > Number(a["data-to"] || 1e9)
    : false;

export const formatNumber = (n, lang) => Math.round(n).toLocaleString(lang === "en" ? "en-US" : "ru-RU");

const classesOf = (a) => String(a.class || "").split(/\s+/).filter(Boolean);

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

function parseStyle(s) {
  const out = {};
  for (const part of String(s).split(";")) {
    const i = part.indexOf(":");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (!k) continue;
    out[k.startsWith("--") ? k : k.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] = v;
  }
  return out;
}

const RENAME = {
  class: "className",
  for: "htmlFor",
  tabindex: "tabIndex",
  colspan: "colSpan",
  rowspan: "rowSpan",
  readonly: "readOnly",
  maxlength: "maxLength",
  "xlink:href": "xlinkHref",
  "xml:space": "xmlSpace",
  "xml:lang": "xmlLang",
};

function toProps(a, extraClass, extraStyle) {
  const p = {};
  for (const [k, v] of Object.entries(a)) {
    if (k === "style") p.style = parseStyle(v);
    else if (RENAME[k]) p[RENAME[k]] = v;
    else if (k.startsWith("data-") || k.startsWith("aria-")) p[k] = v;
    else if (k.includes("-")) p[k.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase())] = v; // stroke-width → strokeWidth
    else p[k] = v;
  }
  if (extraClass.length) p.className = [p.className, ...extraClass].filter(Boolean).join(" ");
  if (extraStyle) p.style = { ...(p.style || {}), ...extraStyle };
  // form controls in figures are uncontrolled: keep the authored value as the default
  if ("value" in p && !("onChange" in p)) {
    p.defaultValue = p.value;
    delete p.value;
  }
  if ("checked" in p) {
    p.defaultChecked = p.checked !== false;
    delete p.checked;
  }
  return p;
}

const VOID = new Set(["br", "hr", "img", "input", "meta", "link", "source", "wbr", "col", "area", "track", "embed"]);

function renderNode(n, ctx, key) {
  if (n == null) return null;
  if (typeof n === "string") return n;
  const a = n.a || {};
  if (a.lang && a.lang !== ctx.lang) return null;
  if (a["data-code"] && ctx.code && a["data-code"] !== ctx.code) return null;
  if (n.t === "only-code") return (n.c || []).map((c, i) => renderNode(c, ctx, i));

  const extra = [];
  let style = null;
  let inner = ctx;
  const off = isOff(a, ctx.step);
  if (ctx.step != null) {
    if (off) extra.push("off");
    if (a["data-lit"] != null && stepList(a["data-lit"]).includes(ctx.step)) extra.push("lit");
    if (a["data-dim"] != null && stepList(a["data-dim"]).includes(ctx.step)) extra.push("dim");
  }
  if (classesOf(a).includes("ctx") && a["data-scale"] != null) inner = { ...ctx, scale: Number(a["data-scale"]) || 1 };
  if (n.t === "i" && a["data-w"] != null && ctx.scale) {
    style = { width: off ? "0" : `${(Number(a["data-w"]) / ctx.scale) * 100}%` };
  }

  const props = { ...toProps(a, extra, style), key };
  const href = a.href || a["xlink:href"];
  if (n.t === "a" && ctx.navigate && typeof href === "string" && href.startsWith("/")) {
    props.onClick = (e) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      ctx.navigate(href);
    };
  }
  if (VOID.has(n.t)) return createElement(n.t, props);
  if (a["data-sum-of"] != null && ctx.sums) {
    return createElement(n.t, props, formatNumber(ctx.sums[a["data-sum-of"]] || 0, ctx.lang));
  }
  const kids = (n.c || []).map((c, i) => renderNode(c, inner, i));
  return createElement(n.t, props, ...kids);
}

export function Markup({ nodes, lang, code = null, navigate = null, step = null, sums = null }) {
  const list = [].concat(nodes || []);
  return <Fragment>{list.map((n, i) => renderNode(n, { lang, code, navigate, step, sums, scale: null }, i))}</Fragment>;
}
