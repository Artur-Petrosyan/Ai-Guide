import "./code.css";

// Highlighted code with a header bar: tabs (when given), file name, copy. html: shiki's output; until it is ready
// (or for plain text) the code shows as it is.
const CodePanelView = ({ text, html, file, tabs, copyLabel, onCopy, bodyRef }) => (
  <div className="ag-code">
    <div className="ag-code-bar">
      {tabs}
      {file && <span className="ag-code-file" title={file}>{file}</span>}
      <button type="button" className="ag-code-copy" onClick={onCopy}>{copyLabel}</button>
    </div>
    <div ref={bodyRef} className="ag-code-body">
      {html ? <div dangerouslySetInnerHTML={{ __html: html }} /> : <pre><code>{text}</code></pre>}
    </div>
  </div>
);

export default CodePanelView;
