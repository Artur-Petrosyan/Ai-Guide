import { BulbOutlined } from "@ant-design/icons";

// The first block of a lesson: what it is in one sentence, when to use it and when not, the smallest example,
// and a link to the worked examples further down (the section with the id "examples").
const InShortView = ({ labels, children }) => (
  <aside className="ag-inshort">
    <div className="ag-inshort-head">
      <BulbOutlined /> <b>{labels.title}</b>
      <a href="#examples">{labels.examples} ↓</a>
    </div>
    {children}
  </aside>
);

export default InShortView;
