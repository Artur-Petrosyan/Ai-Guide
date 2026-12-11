import Markdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";

// An uploaded lesson: Markdown only, never MDX — nothing in it is executed.
// react-markdown is safe by default (no raw HTML, unsafe URLs removed); rehype-sanitize with its default schema
// (GitHub's) makes sure of it after the plugins too, as react-markdown's own security section advises.
// Headings get ids from rehype-slug (the search links to them, see features/search/model/utils/searchSections.js);
// the sanitizer prefixes every id with "user-content-", so an id from the lesson can never clash with one of the site.
// components: what code blocks, images and links render as.
const MarkdownBodyView = ({ text, components }) => (
  <div className="ag-prose ag-community-body">
    <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSlug, rehypeSanitize]} components={components}>
      {text || ""}
    </Markdown>
  </div>
);

export default MarkdownBodyView;
