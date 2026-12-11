import { Typography } from "antd";
import { ExportOutlined } from "@ant-design/icons";

// What the source marker opens: publisher, title (a link), the page's point in our words, the date it was checked.
const SourceCardView = ({ source, note, labels }) => (
  <div className="ag-cite-card">
    <div className="ag-cite-pub">{source.publisher}</div>
    <a href={source.url} target="_blank" rel="noreferrer" className="ag-cite-title">
      {source.title} <ExportOutlined />
    </a>
    {note && (
      <div className="ag-cite-note">
        <div className="ag-cite-label">{labels.says}</div>
        {note}
      </div>
    )}
    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
      {labels.checked}: {source.checked}
    </Typography.Text>
  </div>
);

export default SourceCardView;
