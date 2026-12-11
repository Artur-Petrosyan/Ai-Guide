import useCodeTabs from "../model/hooks/useCodeTabs.js";
import CodeGroupView from "../ui/CodeGroupView.jsx";
import CodeTabsSwitchView from "../ui/CodeTabsSwitchView.jsx";
import CodePanel from "./CodePanel.jsx";
import MarkdownPre from "./MarkdownPre.jsx";

// <CodeTabs> with fences or <CodeBlock>s inside, or blocks={[…]}: Python and JS variants become tabs.
const CodeTabs = ({ blocks, children }) => {
  const { panels, hasTabs, code, onCodeChange } = useCodeTabs({ blocks, children, fenceComponent: MarkdownPre });
  const tabs = hasTabs && <CodeTabsSwitchView code={code} onCodeChange={onCodeChange} />;
  return (
    <CodeGroupView>
      {panels.map(({ key, ...panel }, i) => <CodePanel key={key} {...panel} tabs={i === 0 ? tabs : null} />)}
    </CodeGroupView>
  );
};

export default CodeTabs;
