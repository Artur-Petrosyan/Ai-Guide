import { TeamOutlined } from "@ant-design/icons";
import StatusDotView from "../../../shared/ui/StatusDotView.jsx";

// One search result: where it is (lesson › section; lessons by authors marked), and the text around the match.
const SearchHitView = ({ community, status, statusLabel, lesson, section, snippet, communityLabel }) => (
  <div className="ag-hit">
    <div className="ag-hit-where">
      {community ? <TeamOutlined className="ag-hit-icon" /> : <StatusDotView status={status} label={statusLabel} />} {lesson}
      {section ? ` › ${section}` : ""}
      {community && <span className="ag-hit-kind">{communityLabel}</span>}
    </div>
    {snippet && <div className="ag-hit-snip">{snippet.map((p, k) => (p.mark ? <mark key={k}>{p.text}</mark> : p.text))}</div>}
  </div>
);

export default SearchHitView;
