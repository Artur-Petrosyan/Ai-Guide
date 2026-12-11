import { Tooltip } from "antd";
import { useSettings } from "../app/settings.jsx";
import { t } from "../i18n/ui.js";

const COLORS = { ready: "var(--ag-do)", moving: "var(--ag-note)", planned: "var(--ag-border)" };

// A small dot that shows whether a lesson is on the site, being moved, or planned.
export function StatusDot({ status }) {
  const { lang } = useSettings();
  return (
    <Tooltip title={t(lang, status)}>
      <span
        className="ag-dot"
        style={{ background: COLORS[status] || COLORS.planned }}
        aria-label={t(lang, status)}
        role="img"
      />
    </Tooltip>
  );
}
