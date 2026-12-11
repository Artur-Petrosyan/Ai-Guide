import useSettings from "../../../settings/model/hooks/useSettings.js";

const LABELS = {
  en: { title: "In short", examples: "Examples: how to and how not to" },
  ru: { title: "Коротко", examples: "Примеры: как надо и как не надо" },
};

// The words of the "In short" block in the reader's language.
export default function useInShort() {
  const { lang } = useSettings();
  return { labels: LABELS[lang] || LABELS.en };
}
