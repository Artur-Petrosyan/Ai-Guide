import useTexts from "../../../settings/model/hooks/useTexts.js";
import { LESSONS, TRACKS } from "../data/tracks.js";

const STATUSES = ["ready", "moving", "planned"];

// The home page: how many lessons are ready, being moved or planned, and every track with its lessons.
export default function useHomePage() {
  const { lang, t } = useTexts();
  return {
    t,
    counts: STATUSES.map((status) => ({ status, label: t(status), count: LESSONS.filter((l) => l.status === status).length })),
    tracks: TRACKS.map((track, i) => ({
      id: track.id,
      number: i,
      title: track.title[lang],
      course: track.course || null,
      lessons: track.lessons.map((l) => ({ slug: l.slug, title: l.title[lang], status: l.status, statusLabel: t(l.status) })),
    })),
  };
}
