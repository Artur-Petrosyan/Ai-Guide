import useCodePanel from "../model/hooks/useCodePanel.js";
import CodePanelView from "../ui/CodePanelView.jsx";

const CodePanel = ({ text, syntax, file, tabs }) => {
  const props = useCodePanel({ text, syntax });
  return <CodePanelView text={text} file={file} tabs={tabs} {...props} />;
};

export default CodePanel;
