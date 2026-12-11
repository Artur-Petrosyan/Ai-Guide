import { createContext, useContext, useEffect, useMemo, useState } from "react";

// Reader settings: site language, code language in examples, light/dark theme. Kept in localStorage.
const SettingsContext = createContext(null);

const read = (key, allowed, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: settings just won't persist */
  }
};

export function SettingsProvider({ children }) {
  const systemDark = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  const [lang, setLang] = useState(() => read("ag.lang", ["en", "ru"], "en"));
  const [code, setCode] = useState(() => read("ag.code", ["py", "js"], "py"));
  const [mode, setMode] = useState(() => read("ag.mode", ["light", "dark"], systemDark ? "dark" : "light"));

  useEffect(() => {
    save("ag.lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => save("ag.code", code), [code]);
  useEffect(() => {
    save("ag.mode", mode);
    document.documentElement.dataset.theme = mode;
  }, [mode]);

  const value = useMemo(() => ({ lang, setLang, code, setCode, mode, setMode }), [lang, code, mode]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside <SettingsProvider>");
  return ctx;
}
