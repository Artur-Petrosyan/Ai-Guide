import { Children, isValidElement } from "react";

// Text that may differ by language ({ en, ru }, when comments are translated) → the text for this language.
export const pickText = (value, lang) => (value && typeof value === "object" ? value[lang] ?? value.en ?? "" : value ?? "");

// A markdown fence as block props: ```python file=agent.py  (meta reaches us as data-meta, see vite.config.js).
// python/js fences become the Python/JS variants; add `notab` to the meta to show one regardless of the switch,
// or `code=py` / `code=js` to make any fence (PowerShell commands, say) follow the switch.
export function fenceBlock(children) {
  const codeEl = Children.toArray(children).find(isValidElement);
  if (!codeEl) return null;
  const { className = "", children: raw, "data-meta": meta = "" } = codeEl.props;
  const syntax = (className.match(/language-([\w-]+)/) || [])[1];
  const m = String(meta).match(/file=(?:"([^"]+)"|(\S+))/);
  const forced = String(meta).match(/\bcode=(py|js)\b/);
  const variant = forced ? forced[1] : syntax === "python" || syntax === "py" ? "py" : syntax === "javascript" || syntax === "js" ? "js" : undefined;
  return {
    text: Children.toArray(raw).join(""),
    syntax,
    file: m ? m[1] || m[2] : undefined,
    code: /\bnotab\b/.test(meta) ? undefined : variant,
  };
}

// The blocks inside <CodeTabs>…</CodeTabs>: markdown fences (elements of fenceComponent) or <CodeBlock> elements.
export function blocksFromChildren(children, fenceComponent) {
  return Children.toArray(children)
    .filter(isValidElement)
    .map((c) => (c.type === fenceComponent ? fenceBlock(c.props.children) : c.props))
    .filter((p) => p && p.text != null);
}
