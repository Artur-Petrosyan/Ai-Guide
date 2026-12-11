import { useEffect, useRef, useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { highlight } from "../utils/highlighter.js";

const LABELS = {
  en: { copy: "Copy", copied: "Copied", fail: "Selected — press Ctrl+C" },
  ru: { copy: "Копировать", copied: "Скопировано", fail: "Выделено — Ctrl+C" },
};

// One code panel: the highlighted HTML (null until shiki is ready, or for plain text) and the copy button.
// Copy writes to the clipboard; where that isn't allowed, it selects the code so Ctrl+C works.
export default function useCodePanel({ text, syntax }) {
  const { lang } = useSettings();
  const labels = LABELS[lang] || LABELS.en;
  const [html, setHtml] = useState(null);
  const [copied, setCopied] = useState(null);
  const bodyRef = useRef(null);

  useEffect(() => {
    let live = true;
    setHtml(null);
    if (syntax === "text") return undefined;
    highlight(text, syntax)
      .then((out) => {
        if (live) setHtml(out);
      })
      .catch(() => {}); // plain text stays on screen
    return () => {
      live = false;
    };
  }, [text, syntax]);

  const onCopy = () => {
    const done = (message) => {
      setCopied(message);
      setTimeout(() => setCopied(null), 1600);
    };
    const selectInstead = () => {
      const node = bodyRef.current;
      if (!node) return;
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      done(labels.fail);
    };
    try {
      navigator.clipboard.writeText(text).then(() => done(labels.copied), selectInstead);
    } catch {
      selectInstead();
    }
  };

  return { html, copyLabel: copied || labels.copy, onCopy, bodyRef };
}
