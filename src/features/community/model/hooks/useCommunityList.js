import { useEffect, useState } from "react";
import { api } from "../../../../shared/model/utils/apiClient.js";
import { formatServerDate } from "../../../../shared/model/utils/formatDate.js";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";

// /community — published lessons by the guide's authors: title, author, when published.
export default function useCommunityList() {
  const { lang, ta, errorText } = useTexts();
  const { available } = useAuth();
  const [lessons, setLessons] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (available) api("GET", "/lessons").then((d) => setLessons(d.lessons), (e) => setError(e.code));
  }, [available]);

  return {
    ta,
    noServer: available === false,
    loading: Boolean(available && !lessons && !error),
    error: error && errorText(error),
    lessons: lessons && lessons.map((l) => ({
      slug: l.slug,
      title: (lang === "ru" && l.titleRu) || l.titleEn,
      byline: `${ta("by")} ${l.author} · ${formatServerDate(l.publishedAt, lang)}`,
    })),
  };
}
