import { Children, isValidElement, useEffect, useRef, useState } from "react";
import { useSettings } from "../../app/settings.jsx";
import { highlight, syntaxFor } from "./highlighter.js";
import "./code.css";

const T = {
  en: { copy: "Copy", copied: "Copied", fail: "Selected — press Ctrl+C" },
  ru: { copy: "Копировать", copied: "Скопировано", fail: "Выделено — Ctrl+C" },
};

const pick = (v, lang) => (v && typeof v === "object" ? v[lang] ?? v.en ?? "" : v ?? "");

// Highlighted code with a header bar: tabs (when given), file name, copy.
function CodeView({ text, syntax, file, tabs }) {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  const [html, setHtml] = useState(null);
  const [label, setLabel] = useState(null);
  const pre = useRef(null);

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

  const copy = () => {
    const done = (msg) => {
      setLabel(msg);
      setTimeout(() => setLabel(null), 1600);
    };
    const fallback = () => {
      const node = pre.current;
      if (!node) return;
      const r = document.createRange();
      r.selectNodeContents(node);
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      done(t.fail);
    };
    try {
      navigator.clipboard.writeText(text).then(() => done(t.copied), fallback);
    } catch {
      fallback();
    }
  };

  return (
    <div className="ag-code">
      <div className="ag-code-bar">
        {tabs}
        {file && <span className="ag-code-file" title={file}>{file}</span>}
        <button type="button" className="ag-code-copy" onClick={copy}>{label || t.copy}</button>
      </div>
      <div ref={pre} className="ag-code-body">
        {html ? <div dangerouslySetInnerHTML={{ __html: html }} /> : <pre><code>{text}</code></pre>}
      </div>
    </div>
  );
}

// One code block. code: "py" | "js" marks a language variant; text may be { en, ru } when comments differ.
export function CodeBlock({ text, code, syntax, file }) {
  const { lang } = useSettings();
  const body = pick(text, lang).replace(/\n$/, "");
  return <CodeView text={body} syntax={syntaxFor({ syntax, code, file })} file={file} />;
}

// Blocks from markdown fences inside <CodeTabs>…</CodeTabs>, or from a `blocks` prop (converted lessons).
// A Python and a JS variant show as tabs that follow the site-wide Python/JS switch; other blocks always show.
export function CodeTabs({ blocks, children }) {
  const { lang, code, setCode } = useSettings();
  const list =
    blocks ||
    Children.toArray(children)
      .filter(isValidElement)
      .map((c) => (c.type === MarkdownPre ? fenceProps(c.props.children) : c.props))
      .filter((p) => p && p.text != null);
  const py = list.find((b) => b.code === "py");
  const js = list.find((b) => b.code === "js");
  const tabs = py && js && (
    <span className="ag-code-tabs" role="group" aria-label="Code language">
      {[["py", "Python"], ["js", "JS"]].map(([k, name]) => (
        <button key={k} type="button" aria-pressed={code === k} onClick={() => setCode(k)}>{name}</button>
      ))}
    </span>
  );
  const shown = list.filter((b) => !(py && js) || !b.code || b.code === code);
  return (
    <div className="ag-code-group">
      {shown.map((b, i) => (
        <CodeView
          key={`${b.file || ""}:${b.code || ""}:${i}`}
          text={pick(b.text, lang).replace(/\n$/, "")}
          syntax={syntaxFor(b)}
          file={b.file}
          tabs={i === 0 ? tabs : null}
        />
      ))}
    </div>
  );
}

// A markdown fence as block props: ```python file=agent.py  (meta reaches us as data-meta, see vite.config.js).
// python/js fences become the Python/JS variants; add `notab` to the meta to show one regardless of the switch,
// or `code=py` / `code=js` to make any fence (PowerShell commands, say) follow the switch.
function fenceProps(children) {
  const codeEl = Children.toArray(children).find(isValidElement);
  if (!codeEl) return null;
  const { className = "", children: raw, "data-meta": meta = "" } = codeEl.props;
  const syntax = (className.match(/language-([\w-]+)/) || [])[1];
  const m = String(meta).match(/file=(?:"([^"]+)"|(\S+))/);
  const forced = String(meta).match(/code=(py|js)/);
  const variant = forced ? forced[1] : syntax === "python" || syntax === "py" ? "py" : syntax === "javascript" || syntax === "js" ? "js" : undefined;
  return {
    text: Children.toArray(raw).join(""),
    syntax,
    file: m ? m[1] || m[2] : undefined,
    code: /\bnotab\b/.test(meta) ? undefined : variant,
  };
}

export function MarkdownPre({ children }) {
  const p = fenceProps(children);
  if (!p) return <pre>{children}</pre>;
  return <CodeBlock {...p} />;
}
