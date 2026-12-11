import { useEffect, useMemo, useState } from "react";
import { readSetting, saveSetting } from "../utils/storedSetting.js";

// Reader settings: site language, code language in examples, light/dark theme. Kept in localStorage; the language
// and the theme are also set on <html> (lang, data-theme) for the CSS and screen readers.
export default function useSettingsState() {
  const systemDark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  const [lang, setLang] = useState(() => readSetting("ag.lang", ["en", "ru"], "en"));
  const [code, setCode] = useState(() => readSetting("ag.code", ["py", "js"], "py"));
  const [mode, setMode] = useState(() => readSetting("ag.mode", ["light", "dark"], systemDark ? "dark" : "light"));

  useEffect(() => {
    saveSetting("ag.lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => saveSetting("ag.code", code), [code]);
  useEffect(() => {
    saveSetting("ag.mode", mode);
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  return useMemo(() => ({ lang, setLang, code, setCode, mode, setMode }), [lang, code, mode]);
}
