import { Link } from "react-router";
import { Button, Result } from "antd";
import { useSettings } from "../app/settings.jsx";
import { t } from "../i18n/ui.js";

export function NotFound() {
  const { lang } = useSettings();
  return (
    <Result
      status="404"
      title="404"
      subTitle={t(lang, "notFound")}
      extra={<Link to="/"><Button type="primary">{t(lang, "home")}</Button></Link>}
    />
  );
}
