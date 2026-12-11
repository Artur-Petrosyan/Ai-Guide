// An uploaded lesson: Markdown only, never MDX — nothing in it is executed.
// react-markdown is safe by default (no raw HTML, unsafe URLs removed); rehype-sanitize with its default schema
// (GitHub's) makes sure of it after the plugins too, as react-markdown's own security section advises.
// Headings get ids from rehype-slug (the search links to them, see src/layout/searchSections.js); the sanitizer
// prefixes every id with "user-content-", so an id from the lesson can never clash with one of the site.
// Fenced code goes through the site's CodeBlock (shiki escapes the text), so it looks like code in the lessons.
import { useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import { useSettings } from "../../app/settings.jsx";
import { ta } from "../../i18n/accountUi.js";
import { CodeBlock } from "../code/CodeTabs.jsx";

// Only images uploaded to a lesson (/api/images/<id>: the server checks them and strips their metadata). An image
// from anywhere else is never loaded — it would tell another site who reads the lesson — and shows as its caption.
const UPLOADED = /^\/api\/images\/[A-Za-z0-9_-]{22}$/;

function LessonImage({ src, alt }) {
  const { lang } = useSettings();
  const [failed, setFailed] = useState(false); // deleted since, or not visible to this reader: the caption instead
  if (!UPLOADED.test(src || "")) {
    return <span className="ag-img-blocked" title={ta(lang, "imgBlocked")}>[{alt || "image"}]</span>;
  }
  if (failed) return <span className="ag-img-blocked">[{alt || "image"}]</span>;
  return <img src={src} alt={alt || ""} loading="lazy" decoding="async" onError={() => setFailed(true)} />;
}

const textOf = (node) => (node.type === "text" ? node.value : (node.children || []).map(textOf).join(""));

const components = {
  pre({ node, children }) {
    const code = node?.children?.find((c) => c.tagName === "code");
    if (!code) return <pre>{children}</pre>;
    const cls = (code.properties?.className || []).find((c) => String(c).startsWith("language-"));
    return <CodeBlock text={textOf(code)} syntax={cls ? String(cls).slice("language-".length) : undefined} />;
  },
  img: LessonImage,
  a({ node, children, ...props }) {
    const external = /^https?:\/\//.test(props.href || "");
    return <a {...props} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{children}</a>;
  },
};

export function MarkdownView({ text }) {
  return (
    <div className="ag-prose ag-community-body">
      <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug, rehypeSanitize]} components={components}>
        {text || ""}
      </Markdown>
    </div>
  );
}
