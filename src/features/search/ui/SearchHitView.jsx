import { ReadOutlined, TeamOutlined } from "@ant-design/icons";

// One search result: where it is (lesson › section; a book for the guide's lessons, people for lessons by
// authors, which are also labelled), and the text around the match.
const SearchHitView = ({ community, lesson, section, snippet, communityLabel }) => (
  <div className="ag-hit">
    <div className="ag-hit-where">
      {community ? <TeamOutlined className="ag-hit-icon" /> : <ReadOutlined className="ag-hit-icon" />} {lesson}
      {section ? ` › ${section}` : ""}
      {community && <span className="ag-hit-kind">{communityLabel}</span>}
    </div>
    {snippet && <div className="ag-hit-snip">{snippet.map((p, k) => (p.mark ? <mark key={k}>{p.text}</mark> : p.text))}</div>}
  </div>
);

export default SearchHitView;
