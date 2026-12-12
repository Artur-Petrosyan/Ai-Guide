import useSettings from "./useSettings.js";
import useTexts from "./useTexts.js";

// The header switches: language, code language, coding agent, theme.
export default function useSettingsBar() {
  const { lang, setLang, code, setCode, agent, setAgent, mode, setMode } = useSettings();
  const { t } = useTexts();
  const dark = mode === "dark";
  return {
    lang,
    onLangChange: setLang,
    code,
    onCodeChange: setCode,
    agent,
    onAgentChange: setAgent,
    dark,
    onToggleTheme: () => setMode(dark ? "light" : "dark"),
    labels: { language: t("language"), code: t("code"), agent: t("agent"), theme: t("theme"), switchTo: t(dark ? "light" : "dark") },
  };
}
