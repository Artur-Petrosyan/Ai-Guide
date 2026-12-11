import useCodeBlock from "../model/hooks/useCodeBlock.js";
import CodePanel from "./CodePanel.jsx";

// <CodeBlock text code syntax file /> — one block, in the reader's language when the text has two.
const CodeBlock = (props) => {
  const block = useCodeBlock(props);
  return <CodePanel {...block} />;
};

export default CodeBlock;
