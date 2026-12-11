import { Tooltip } from "antd";

const COLORS = { ready: "var(--ag-do)", moving: "var(--ag-note)", planned: "var(--ag-border)" };

// A small dot that shows whether a lesson is on the site, being moved, or planned. label: the status in words.
const StatusDotView = ({ status, label }) => (
  <Tooltip title={label}>
    <span className="ag-dot" style={{ background: COLORS[status] || COLORS.planned }} aria-label={label} role="img" />
  </Tooltip>
);

export default StatusDotView;
