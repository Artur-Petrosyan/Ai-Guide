import { useEffect, useMemo, useState } from "react";
import { readSetting, saveSetting } from "../utils/storedSetting.js";

const AGENTS = ["claude", "opencode"];

// Reader settings: site language, code language in examples, the coding agent the lessons are about (Claude Code or
// OpenCode), light/dark theme. Kept in localStorage; the language
// and the theme are also set on <html> (lang, data-theme) for the CSS and screen readers.
export default function useSettingsState() {
  const systemDark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  const [lang, setLang] = useState(() => readSetting("ag.lang", ["en", "ru"], "en"));
  const [code, setCode] = useState(() => readSetting("ag.code", ["py", "js"], "py"));
  // a link can ask for one agent's version (?agent=opencode); the choice is then remembered like a click on the switch
  const [agent, setAgent] = useState(() => {
    const asked = typeof location === "object" ? new URLSearchParams(location.search).get("agent") : null;
    return AGENTS.includes(asked) ? asked : readSetting("ag.agent", AGENTS, "claude");
  });
  const [mode, setMode] = useState(() => readSetting("ag.mode", ["light", "dark"], systemDark ? "dark" : "light"));

  useEffect(() => {
    saveSetting("ag.lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => saveSetting("ag.code", code), [code]);
  useEffect(() => saveSetting("ag.agent", agent), [agent]);
  useEffect(() => {
    saveSetting("ag.mode", mode);
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  return useMemo(() => ({ lang, setLang, code, setCode, agent, setAgent, mode, setMode }), [lang, code, agent, mode]);
}
