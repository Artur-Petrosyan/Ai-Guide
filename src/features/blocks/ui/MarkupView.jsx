import { Fragment, createElement } from "react";

// Renders a markup tree: a string, or { t: tag, a: { html attributes }, c: [children] }.
// Lesson figures and player stages are stored this way (converted from the earlier handbooks), so the same
// drawing serves both languages: nodes with a lang attribute render only for the current language.
// [data-code="py|js"] and <only-code data-code> render only for the reader's code language, and links to /learn/…
// navigate inside the site (navigate). Inside a Player: step, stepState(attrs, step) → { off, lit, dim } and sums
// (formatted sums of the context bars) apply the step rules (features/blocks/model/utils/markupSteps.js).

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
const NO_STEP = { off: false, lit: false, dim: false };
const classesOf = (a) => String(a.class || "").split(/\s+/).filter(Boolean);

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
  const state = ctx.step != null && ctx.stepState ? ctx.stepState(a, ctx.step) : NO_STEP;
  if (ctx.step != null) {
    if (state.off) extra.push("off");
    if (state.lit) extra.push("lit");
    if (state.dim) extra.push("dim");
  }
  if (classesOf(a).includes("ctx") && a["data-scale"] != null) inner = { ...ctx, scale: Number(a["data-scale"]) || 1 };
  if (n.t === "i" && a["data-w"] != null && ctx.scale) {
    style = { width: state.off ? "0" : `${(Number(a["data-w"]) / ctx.scale) * 100}%` };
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
  if (a["data-sum-of"] != null && ctx.sums) return createElement(n.t, props, ctx.sums[a["data-sum-of"]] ?? "0");
  const kids = (n.c || []).map((c, i) => renderNode(c, inner, i));
  return createElement(n.t, props, ...kids);
}

const MarkupView = ({ nodes, lang, code = null, navigate = null, step = null, stepState = null, sums = null }) => {
  const list = [].concat(nodes || []);
  const ctx = { lang, code, navigate, step, stepState, sums, scale: null };
  return <Fragment>{list.map((n, i) => renderNode(n, ctx, i))}</Fragment>;
};

export default MarkupView;
