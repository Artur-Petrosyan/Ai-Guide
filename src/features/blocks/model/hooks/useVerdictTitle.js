import useSettings from "../../../settings/model/hooks/useSettings.js";

const TITLES = { en: { do: "Do", dont: "Don’t" }, ru: { do: "Так", dont: "Не так" } };

// The heading of a <Do> or <Dont> column: the author's title, or "Do" / "Don't" in the reader's language.
export default function useVerdictTitle(kind, title) {
  const { lang } = useSettings();
  return title || TITLES[lang][kind];
}
