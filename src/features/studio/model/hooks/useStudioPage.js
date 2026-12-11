import { useEffect, useState } from "react";
import { api } from "../../../../shared/model/utils/apiClient.js";
import { formatServerDate } from "../../../../shared/model/utils/formatDate.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";

// /studio — the author's own lessons: title, status, last change.
export default function useStudioPage() {
  const { lang, ta, errorText } = useTexts();
  const [lessons, setLessons] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api("GET", "/lessons?scope=mine").then((d) => setLessons(d.lessons), (e) => setError(e.code));
  }, []);

  return {
    ta,
    lessons,
    loading: !lessons && !error,
    error: error && errorText(error),
    lessonTitle: (l) => (lang === "ru" && l.titleRu) || l.titleEn,
    formatDate: (value) => formatServerDate(value, lang),
  };
}
