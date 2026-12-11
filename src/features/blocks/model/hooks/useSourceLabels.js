import useSettings from "../../../settings/model/hooks/useSettings.js";

const LABELS = {
  en: { checked: "Checked", open: "Open the source", says: "What it says", missing: "Unknown source" },
  ru: { checked: "Проверено", open: "Открыть источник", says: "Что там сказано", missing: "Неизвестный источник" },
};

// The words around a source: "Checked", "Open the source", … in the reader's language.
export default function useSourceLabels() {
  const { lang } = useSettings();
  return LABELS[lang] || LABELS.en;
}
