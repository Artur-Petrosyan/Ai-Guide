import { createContext } from "react";

// The reader's settings, shared by the whole site (SettingsProvider fills it, useSettings reads it).
const SettingsContext = createContext(null);

export default SettingsContext;
