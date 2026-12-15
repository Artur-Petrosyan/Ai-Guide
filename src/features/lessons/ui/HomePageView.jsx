import { Link } from "react-router";
import { Button, Card, Col, Row, Tag, Typography } from "antd";
import { ArrowRightOutlined } from "@ant-design/icons";

// The home page: the title, "Start here", and a card per track (numbered from 1) with its lessons.
const HomePageView = ({ t, tracks }) => (
  <div className="ag-home">
    <section className="ag-hero">
      <Typography.Title level={1} style={{ marginBottom: 8 }}>AI Handbook</Typography.Title>
      <Typography.Paragraph className="ag-lead">{t("tagline")}</Typography.Paragraph>
      <Link to="/learn/how-to-use">
        <Button type="primary" size="large" icon={<ArrowRightOutlined />} iconPlacement="end">
          {t("startHere")}
        </Button>
      </Link>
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
