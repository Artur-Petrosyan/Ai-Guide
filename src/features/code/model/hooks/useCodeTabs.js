import useSettings from "../../../settings/model/hooks/useSettings.js";
import { blocksFromChildren, pickText } from "../utils/codeText.js";
import { syntaxFor } from "../utils/highlighter.js";

// Blocks from markdown fences inside <CodeTabs>…</CodeTabs>, or from a `blocks` prop (converted lessons).
// A Python and a JS variant show as tabs that follow the site-wide Python/JS switch; other blocks always show.
// fenceComponent: the component MDX renders fences with (MarkdownPre), to tell fences from <CodeBlock> children.
export default function useCodeTabs({ blocks, children, fenceComponent }) {
  const { lang, code, setCode } = useSettings();
  const list = blocks || blocksFromChildren(children, fenceComponent);
  const hasTabs = Boolean(list.find((b) => b.code === "py") && list.find((b) => b.code === "js"));
  const panels = list
    .filter((b) => !hasTabs || !b.code || b.code === code)
    .map((b, i) => ({
      key: `${b.file || ""}:${b.code || ""}:${i}`,
      text: pickText(b.text, lang).replace(/\n$/, ""),
      syntax: syntaxFor(b),
      file: b.file,
    }));
  return { panels, hasTabs, code, onCodeChange: setCode };
}
