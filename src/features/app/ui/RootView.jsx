import { App as AntApp, ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import ruRU from "antd/locale/ru_RU";
import { antdTheme } from "../../../shared/ui/theme/antdTheme.js";

// antd's theme (light or dark) and locale (EN or RU) for everything inside.
const RootView = ({ mode, lang, children }) => (
  <ConfigProvider theme={antdTheme(mode)} locale={lang === "ru" ? ruRU : enUS}>
    <AntApp>{children}</AntApp>
  </ConfigProvider>
);

export default RootView;
