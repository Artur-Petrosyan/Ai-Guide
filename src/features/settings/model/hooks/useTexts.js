import { useMemo } from "react";
import { accountText, errorText } from "../../../../shared/model/data/accountText.js";
import { uiText } from "../../../../shared/model/data/uiText.js";
import useSettings from "./useSettings.js";

// Interface strings in the reader's language: t (site), ta (accounts and studio), errorText (server error codes).
// Hooks pass these to views, so views never pick a language themselves.
export default function useTexts() {
  const { lang } = useSettings();
  return useMemo(() => ({
    lang,
    t: (key) => uiText(lang, key),
    ta: (key) => accountText(lang, key),
    errorText: (code) => errorText(lang, code),
  }), [lang]);
}
