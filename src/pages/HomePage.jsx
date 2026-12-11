import { Link } from "react-router";
import { Button, Card, Col, Row, Space, Tag, Typography } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import { useSettings } from "../app/settings.jsx";
import { t } from "../i18n/ui.js";
import { LESSONS, TRACKS } from "../content/tracks.js";
import { StatusDot } from "../layout/StatusDot.jsx";

const count = (status) => LESSONS.filter((l) => l.status === status).length;

export function HomePage() {
  const { lang } = useSettings();
  return (
    <div className="ag-home">
      <section className="ag-hero">
        <Typography.Title level={1} style={{ marginBottom: 8 }}>AI Guide</Typography.Title>
        <Typography.Paragraph className="ag-lead">{t(lang, "tagline")}</Typography.Paragraph>
        <Space wrap>
          <Link to="/learn/how-to-use">
            <Button type="primary" size="large" icon={<ArrowRightOutlined />} iconPlacement="end">
              {t(lang, "startHere")}
            </Button>
          </Link>
          <Tag><StatusDot status="ready" /> {t(lang, "ready")}: {count("ready")}</Tag>
          <Tag><StatusDot status="moving" /> {t(lang, "moving")}: {count("moving")}</Tag>
          <Tag><StatusDot status="planned" /> {t(lang, "planned")}: {count("planned")}</Tag>
        </Space>
      </section>

      <Row gutter={[16, 16]}>
        {TRACKS.map((track, i) => (
          <Col key={track.id} xs={24} md={12} xl={8}>
            <Card
              title={<span><span className="ag-track-n">{i}</span>{track.title[lang]}</span>}
              extra={track.course && <Tag color="blue">{t(lang, "course")} {track.course}</Tag>}
              className="ag-track-card"
            >
              <ul className="ag-track-list">
                {track.lessons.map((l) => (
                  <li key={l.slug}>
                    <StatusDot status={l.status} />
                    <Link to={`/learn/${l.slug}`}>{l.title[lang]}</Link>
                  </li>
                ))}
              </ul>
            </Card>
          </Col>
        ))}
      </Row>
    </div>
  );
}
