import { Link } from "react-router";
import { ReadOutlined } from "@ant-design/icons";

// The site's name in the header, a link home.
const BrandView = () => (
  <Link to="/" className="ag-brand" aria-label="AI Handbook — home">
    <ReadOutlined />
    <span>AI Handbook</span>
  </Link>
);

export default BrandView;
