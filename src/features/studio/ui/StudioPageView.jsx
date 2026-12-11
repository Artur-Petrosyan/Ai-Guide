import { Link } from "react-router";
import { Alert, Button, Card, Empty, Table } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import StatusTagView from "../../../shared/ui/StatusTagView.jsx";

// My lessons: a table of the author's lessons, and "New lesson".
const StudioPageView = ({ ta, lessons, loading, error, lessonTitle, formatDate }) => (
  <div className="ag-page">
    <Card title={ta("studio")} extra={<Link to="/studio/new"><Button type="primary" icon={<PlusOutlined />}>{ta("newLesson")}</Button></Link>}>
      {error && <Alert type="error" showIcon title={error} />}
      {lessons && !lessons.length && <Empty description={ta("noLessons")} />}
      {lessons?.length > 0 && (
        <Table scroll={{ x: "max-content" }} rowKey="slug" pagination={false} dataSource={lessons} columns={[
          { title: ta("title"), key: "title", render: (_, l) => <Link to={`/studio/${l.slug}`}>{lessonTitle(l)}</Link> },
          { title: ta("status"), dataIndex: "status", render: (s) => <StatusTagView status={s} label={ta(s)} /> },
          { title: ta("updated"), dataIndex: "updatedAt", render: (v) => formatDate(v) },
          { title: "", key: "open", render: (_, l) => l.status === "published" && <Link to={`/community/${l.slug}`}>{ta("open")}</Link> },
        ]} />
      )}
      {loading && <Table loading columns={[]} dataSource={[]} />}
    </Card>
  </div>
);

export default StudioPageView;
