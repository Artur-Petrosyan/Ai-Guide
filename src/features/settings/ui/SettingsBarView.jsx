import { Button, Segmented, Space, Tooltip } from "antd";
import { MoonOutlined, SunOutlined } from "@ant-design/icons";

const LANGS = [{ label: "EN", value: "en" }, { label: "RU", value: "ru" }];
const CODES = [{ label: "Python", value: "py" }, { label: "JS", value: "js" }];
const AGENTS = [{ label: "Claude Code", value: "claude" }, { label: "OpenCode", value: "opencode" }];

// EN/RU, Python/JS, Claude Code/OpenCode and the theme button. compact: wraps on narrow screens (the drawer).
const SettingsBarView = ({ compact, lang, onLangChange, code, onCodeChange, agent, onAgentChange, dark, onToggleTheme, labels }) => (
  <Space size="small" wrap={compact}>
    <Segmented size="small" value={lang} onChange={onLangChange} options={LANGS} aria-label={labels.language} />
    <Segmented size="small" value={code} onChange={onCodeChange} options={CODES} aria-label={labels.code} />
    <Segmented size="small" value={agent} onChange={onAgentChange} options={AGENTS} aria-label={labels.agent} />
    <Tooltip title={labels.switchTo}>
      <Button
        size="small"
        shape="circle"
        icon={dark ? <SunOutlined /> : <MoonOutlined />}
        onClick={onToggleTheme}
        aria-label={labels.theme}
      />
    </Tooltip>
  </Space>
);

export default SettingsBarView;
