// HTML of the earlier handbooks → markup trees for <Markup>, <Figure>, <Player> (see src/features/blocks/ui/MarkupView.jsx).
// Tree: a string, or { t: tag, a: { html attributes }, c: [children] }. Parsed with parse5 (the HTML spec parser):
// SVG tag and attribute names come out in their proper case (viewBox, clipPath).
import { parseFragment } from "parse5";

// Whitespace-only text inside these is layout noise; elsewhere a space between inline elements matters.
const STRUCTURAL = new Set([
  "svg", "g", "defs", "marker", "clipPath", "linearGradient", "radialGradient", "pattern", "mask", "symbol",
  "ul", "ol", "table", "thead", "tbody", "tfoot", "tr", "select", "figure", "colgroup",
]);

function attrsOf(el) {
  const a = {};
  for (const { name, value, prefix } of el.attrs || []) a[prefix ? `${prefix}:${name}` : name] = value;
  return a;
}

export function toTree(node, { pre = false, parent = "" } = {}) {
  if (node.nodeName === "#text") {
    const v = node.value;
    if (pre) return v;
    if (!/\S/.test(v)) return STRUCTURAL.has(parent) ? null : " ";
    return v.replace(/\s+/g, " ");
  }
  if (node.nodeName === "#comment" || !node.tagName) return null;
  const t = node.tagName;
  const inPre = pre || t === "pre" || t === "textarea";
  const content = t === "template" ? node.content.childNodes : node.childNodes || [];
  const c = content.map((ch) => toTree(ch, { pre: inPre, parent: t })).filter((x) => x !== null);
  const out = { t };
  const a = attrsOf(node);
  if (Object.keys(a).length) out.a = a;
  if (c.length) out.c = c;
  return out;
}

export function parseHtml(html) {
  return parseFragment(html).childNodes;
}

// depth-first search over parse5 nodes
export function find(nodes, test) {
  for (const n of [].concat(nodes)) {
    if (n.tagName && test(n)) return n;
    const kids = n.tagName === "template" ? n.content.childNodes : n.childNodes || [];
    const hit = find(kids, test);
    if (hit) return hit;
  }
  return null;
}
export function findAll(nodes, test, out = []) {
  for (const n of [].concat(nodes)) {
    if (n.tagName && test(n)) out.push(n);
    const kids = n.tagName === "template" ? n.content.childNodes : n.childNodes || [];
    findAll(kids, test, out);
  }
  return out;
}
export const attr = (n, name) => (n.attrs || []).find((x) => x.name === name)?.value;
export const hasClass = (n, cls) => String(attr(n, "class") || "").split(/\s+/).includes(cls);
const kidsTree = (n, parent) =>
  (n.childNodes || []).map((ch) => toTree(ch, { parent: parent || n.tagName })).filter((x) => x !== null && x !== " ");

// <div class="player" data-player …> → { label, speed, stageClass, stage: [trees], caps: [[trees], …] }
export function playerSpec(el) {
  const stage = find(el.childNodes, (n) => hasClass(n, "stage"));
  const caps = find(el.childNodes, (n) => n.tagName === "ol" && hasClass(n, "caps"));
  const spec = {
    label: attr(el, "aria-label") || "",
    speed: Number(attr(el, "data-speed") || 2800),
    stageClass: attr(stage, "class") || "stage",
    stage: kidsTree(stage, "div"),
    caps: (caps?.childNodes || []).filter((n) => n.tagName === "li").map((li) => kidsTree(li, "li")),
  };
  return spec;
}

// Plain text of a tree for one language (for inventory and search).
export function treeText(tree, lang) {
  const walk = (n) => {
    if (n == null) return "";
    if (typeof n === "string") return n;
    if (n.a?.lang && n.a.lang !== lang) return "";
    return (n.c || []).map(walk).join("");
  };
  return [].concat(tree).map(walk).join("").replace(/\s+/g, " ").trim();
}
