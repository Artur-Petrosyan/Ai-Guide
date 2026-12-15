import useSettings from "../../../settings/model/hooks/useSettings.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { TRACKS, lessonTitle } from "../data/tracks.js";

// The home page: every track, numbered from 1, with its lessons in the reader's language.
export default function useHomePage() {
  const { lang, t } = useTexts();
  const { agent } = useSettings();
  return {
    t,
    tagline: t(agent === "opencode" ? "taglineOpencode" : "tagline"),
    tracks: TRACKS.map((track, i) => ({
      id: track.id,
      number: i + 1,
      title: track.title[lang],
      lessons: track.lessons.map((l) => ({ slug: l.slug, title: lessonTitle(l, lang, agent) })),
    })),
  };
}
