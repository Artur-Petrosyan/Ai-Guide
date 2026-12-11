import { Link } from "react-router";
import { Button } from "antd";
import { ArrowLeftOutlined, ArrowRightOutlined } from "@ant-design/icons";

// The previous and the next lesson, at the end of a lesson.
const PrevNextView = ({ prev, next }) => (
  <nav className="ag-prevnext">
    {prev ? (
      <Link to={`/learn/${prev.slug}`}>
        <Button icon={<ArrowLeftOutlined />}>{prev.title}</Button>
      </Link>
    ) : <span />}
    {next && (
      <Link to={`/learn/${next.slug}`}>
        <Button className="ag-next" type="primary" ghost icon={<ArrowRightOutlined />} iconPlacement="end">{next.title}</Button>
      </Link>
    )}
  </nav>
);

export default PrevNextView;
