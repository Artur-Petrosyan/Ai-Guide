import { Alert } from "antd";

// A page that is only a notice: no server, not found, an error.
const PageAlertView = ({ type = "info", title }) => (
  <div className="ag-page"><Alert type={type} showIcon title={title} /></div>
);

export default PageAlertView;
