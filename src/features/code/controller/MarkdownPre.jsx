import useFenceBlock from "../model/hooks/useFenceBlock.js";
import CodeBlock from "./CodeBlock.jsx";

// What a markdown fence in a lesson renders as: a code block (or a plain <pre> for anything else).
const MarkdownPre = ({ children }) => {
  const block = useFenceBlock(children);
  return block ? <CodeBlock {...block} /> : <pre>{children}</pre>;
};

export default MarkdownPre;
