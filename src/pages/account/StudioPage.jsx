// /studio — the author's own lessons.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Alert, Button, Card, Empty, Table } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { api } from "../../app/api.js";
import { useSettings } from "../../app/settings.jsx";
import { errorText, ta } from "../../i18n/accountUi.js";
import { StatusTag, when } from "./StatusTag.jsx";

export function StudioPage() {
  const { lang } = useSettings();
  const [lessons, setLessons] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api("GET", "/lessons?scope=mine").then((d) => setLessons(d.lessons), (e) => setError(e.code));
  }, []);

  const title = (l) => (lang === "ru" && l.titleRu) || l.titleEn;
  return (
    <div className="ag-page">
      <Card title={ta(lang, "studio")} extra={<Link to="/studio/new"><Button type="primary" icon={<PlusOutlined />}>{ta(lang, "newLesson")}</Button></Link>}>
        {error && <Alert type="error" showIcon title={errorText(lang, error)} />}
        {lessons && !lessons.length && <Empty description={ta(lang, "noLessons")} />}
        {lessons?.length > 0 && (
          <Table scroll={{ x: "max-content" }} rowKey="slug" pagination={false} dataSource={lessons} columns={[
            { title: ta(lang, "title"), key: "title", render: (_, l) => <Link to={`/studio/${l.slug}`}>{title(l)}</Link> },
            { title: ta(lang, "status"), dataIndex: "status", render: (s) => <StatusTag status={s} lang={lang} /> },
            { title: ta(lang, "updated"), dataIndex: "updatedAt", render: (v) => when(v, lang) },
            { title: "", key: "open", render: (_, l) => l.status === "published" && <Link to={`/community/${l.slug}`}>{ta(lang, "open")}</Link> },
          ]} />
        )}
        {!lessons && !error && <Table loading columns={[]} dataSource={[]} />}
      </Card>
    </div>
  );
}
