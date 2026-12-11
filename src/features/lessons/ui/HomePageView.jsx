import { Link } from "react-router";
import { Button, Card, Col, Row, Space, Tag, Typography } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";
import StatusDotView from "../../../shared/ui/StatusDotView.jsx";

// The home page: the title, "Start here", lesson counts by status, and a card per track.
const HomePageView = ({ t, counts, tracks }) => (
  <div className="ag-home">
    <section className="ag-hero">
      <Typography.Title level={1} style={{ marginBottom: 8 }}>AI Guide</Typography.Title>
      <Typography.Paragraph className="ag-lead">{t("tagline")}</Typography.Paragraph>
      <Space wrap>
        <Link to="/learn/how-to-use">
          <Button type="primary" size="large" icon={<ArrowRightOutlined />} iconPlacement="end">
            {t("startHere")}
          </Button>
        </Link>
        {counts.map(({ status, label, count }) => (
          <Tag key={status}><StatusDotView status={status} label={label} /> {label}: {count}</Tag>
        ))}
      </Space>
    </section>

    <Row gutter={[16, 16]}>
      {tracks.map((track) => (
        <Col key={track.id} xs={24} md={12} xl={8}>
          <Card
            title={<span><span className="ag-track-n">{track.number}</span>{track.title}</span>}
            extra={track.course && <Tag color="blue">{t("course")} {track.course}</Tag>}
            className="ag-track-card"
          >
            <ul className="ag-track-list">
              {track.lessons.map((l) => (
                <li key={l.slug}>
                  <StatusDotView status={l.status} label={l.statusLabel} />
                  <Link to={`/learn/${l.slug}`}>{l.title}</Link>
                </li>
              ))}
            </ul>
          </Card>
        </Col>
      ))}
    </Row>
  </div>
);

export default HomePageView;
