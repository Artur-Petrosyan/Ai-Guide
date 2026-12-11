import useTexts from "../../../settings/model/hooks/useTexts.js";
import { TRACKS } from "../data/tracks.js";

// The home page: every track, numbered from 1, with its lessons in the reader's language.
export default function useHomePage() {
  const { lang, t } = useTexts();
  return {
    t,
    tracks: TRACKS.map((track, i) => ({
      id: track.id,
      number: i + 1,
      title: track.title[lang],
      course: track.course || null,
      lessons: track.lessons.map((l) => ({ slug: l.slug, title: l.title[lang] })),
    })),
  };
}
