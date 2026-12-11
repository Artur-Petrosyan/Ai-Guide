import { Link } from "react-router";
import { Button, Result } from "antd";

// 404: the page doesn't exist, and a way home.
const NotFoundView = ({ message, homeLabel }) => (
  <Result
    status="404"
    title="404"
    subTitle={message}
    extra={<Link to="/"><Button type="primary">{homeLabel}</Button></Link>}
  />
);

export default NotFoundView;
