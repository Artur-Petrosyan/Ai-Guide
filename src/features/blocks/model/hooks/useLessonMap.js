import useSettings from "../../../settings/model/hooks/useSettings.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { TRACKS, lessonSummary, lessonTitle } from "../../../lessons/model/data/tracks.js";

// Every track and lesson of the site in the reader's language: title, summary, status.
export default function useLessonMap() {
  const { lang, t } = useTexts();
  const { agent } = useSettings();
  const tracks = TRACKS.map((track) => ({
    id: track.id,
    title: track.title[lang] || track.title.en,
    lessons: track.lessons.map((l) => ({
      slug: l.slug,
      status: l.status,
      title: lessonTitle(l, lang, agent),
      summary: lessonSummary(l, lang, agent),
      statusLabel: l.status !== "ready" ? t(l.status) : null,
    })),
  }));
  return { tracks };
}
