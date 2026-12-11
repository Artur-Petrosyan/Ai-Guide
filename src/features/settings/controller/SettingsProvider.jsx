import SettingsContext from "../model/settingsContext.js";
import useSettingsState from "../model/hooks/useSettingsState.js";

// Holds the reader's settings for the whole site.
const SettingsProvider = ({ children }) => {
  const settings = useSettingsState();
  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
};

export default SettingsProvider;
