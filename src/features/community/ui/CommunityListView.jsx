import { Link } from "react-router";
import { Alert, Empty, Spin, Typography } from "antd";

// The list of lessons by authors.
const CommunityListView = ({ ta, noServer, loading, error, lessons }) => (
  <div className="ag-page">
    <Typography.Title level={1}>{ta("community")}</Typography.Title>
    <Typography.Paragraph type="secondary">{ta("communityLead")}</Typography.Paragraph>
    {noServer && <Alert type="info" showIcon title={ta("noServer")} />}
    {error && <Alert type="error" showIcon title={error} />}
    {loading && <Spin />}
    {lessons && !lessons.length && <Empty description={ta("communityEmpty")} />}
    {lessons?.length > 0 && (
      <ul className="ag-community-list">
        {lessons.map((l) => (
          <li key={l.slug}>
            <Link to={`/community/${l.slug}`}>{l.title}</Link>
            <Typography.Text type="secondary">{l.byline}</Typography.Text>
          </li>
        ))}
      </ul>
    )}
  </div>
);

export default CommunityListView;
