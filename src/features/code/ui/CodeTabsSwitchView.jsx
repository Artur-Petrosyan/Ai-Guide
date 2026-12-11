const TABS = [["py", "Python"], ["js", "JS"]];

// The Python / JS buttons in the bar of the first panel of a <CodeTabs> group.
const CodeTabsSwitchView = ({ code, onCodeChange }) => (
  <span className="ag-code-tabs" role="group" aria-label="Code language">
    {TABS.map(([key, name]) => (
      <button key={key} type="button" aria-pressed={code === key} onClick={() => onCodeChange(key)}>{name}</button>
    ))}
  </span>
);

export default CodeTabsSwitchView;
