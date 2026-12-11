import useSettings from "./useSettings.js";
import useTexts from "./useTexts.js";

// The header switches: language, code language, theme.
export default function useSettingsBar() {
  const { lang, setLang, code, setCode, mode, setMode } = useSettings();
  const { t } = useTexts();
  const dark = mode === "dark";
  return {
    lang,
    onLangChange: setLang,
    code,
    onCodeChange: setCode,
    dark,
    onToggleTheme: () => setMode(dark ? "light" : "dark"),
    labels: { language: t("language"), code: t("code"), theme: t("theme"), switchTo: t(dark ? "light" : "dark") },
  };
}
