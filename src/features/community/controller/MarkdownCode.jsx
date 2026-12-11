import { useMemo } from "react";
import CodeBlock from "../../code/controller/CodeBlock.jsx";
import { codeOfPre } from "../model/utils/markdownCode.js";

// What a fenced code block renders as in an author's lesson: the site's code block (shiki escapes the text).
const MarkdownCode = ({ node, children }) => {
  const code = useMemo(() => codeOfPre(node), [node]);
  return code ? <CodeBlock text={code.text} syntax={code.syntax} /> : <pre>{children}</pre>;
};

export default MarkdownCode;
