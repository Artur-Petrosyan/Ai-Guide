import { Popover } from "antd";
import { ReadOutlined } from "@ant-design/icons";
import SourceCardView from "./SourceCardView.jsx";

// A small source marker after a claim; hover or click shows where the fact comes from. A "?" for an unknown id.
const CiteView = ({ id, source, note, labels }) => {
  if (!source) return <sup className="ag-cite ag-cite-missing" title={`${labels.missing}: ${id}`}>?</sup>;
  return (
    <Popover content={<SourceCardView source={source} note={note} labels={labels} />} trigger={["hover", "click"]} placement="top">
      <sup className="ag-cite">
        <button type="button" aria-label={`${labels.open}: ${source.title}`}>
          <ReadOutlined />
        </button>
      </sup>
    </Popover>
  );
};

export default CiteView;
