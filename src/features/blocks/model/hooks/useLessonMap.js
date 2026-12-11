import useTexts from "../../../settings/model/hooks/useTexts.js";
import { TRACKS } from "../../../lessons/model/data/tracks.js";

const PART = { en: "course part", ru: "часть курса" };

// Every track and lesson of the site in the reader's language: title, summary, status, course part.
export default function useLessonMap() {
  const { lang, t } = useTexts();
  const tracks = TRACKS.map((track) => ({
    id: track.id,
    title: track.title[lang] || track.title.en,
    lessons: track.lessons.map((l) => ({
      slug: l.slug,
      status: l.status,
      title: l.title[lang] || l.title.en,
      summary: l.summary ? l.summary[lang] || l.summary.en : null,
      statusLabel: l.status !== "ready" ? t(l.status) : null,
      courseLabel: l.course ? `${PART[lang] || PART.en} ${l.course}` : null,
    })),
  }));
  return { tracks };
}
