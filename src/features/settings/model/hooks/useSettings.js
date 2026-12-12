import { useContext } from "react";
import SettingsContext from "../settingsContext.js";

// The reader's settings anywhere inside <SettingsProvider>: { lang, setLang, code, setCode, agent, setAgent, mode, setMode }.
export default function useSettings() {
  const settings = useContext(SettingsContext);
  if (!settings) throw new Error("useSettings must be used inside <SettingsProvider>");
  return settings;
}
