import { Link } from "react-router";
import { Typography } from "antd";
import StatusTagView from "../../../shared/ui/StatusTagView.jsx";

// A lesson by an author: where it belongs and who wrote it (its status when not published, Edit for its editors),
// the title and the body (an element: the rendered Markdown).
const CommunityLessonView = ({ ta, slug, author, status, statusLabel, canEdit, title, body }) => (
  <article className="ag-page">
    <Typography.Text type="secondary">
      <Link to="/community">{ta("community")}</Link> · {ta("by")} {author}
      {status !== "published" && <> · <StatusTagView status={status} label={statusLabel} /></>}
      {canEdit && <> · <Link to={`/studio/${slug}`}>{ta("edit")}</Link></>}
    </Typography.Text>
    <Typography.Title level={1} style={{ marginTop: 8 }}>{title}</Typography.Title>
    {body}
  </article>
);

export default CommunityLessonView;
