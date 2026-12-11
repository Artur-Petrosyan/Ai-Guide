import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router";
import { api } from "../../../../shared/model/utils/apiClient.js";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";

// /community/:slug — one lesson by an author, in the reader's language (English when there is no Russian text),
// opened at the #section from the address.
export default function useCommunityLesson() {
  const { lang, ta, errorText } = useTexts();
  const { slug } = useParams();
  const { available } = useAuth();
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    setLesson(null);
    setError(null);
    if (available) api("GET", `/lessons/${slug}`).then((d) => setLesson(d.lesson), (e) => setError(e.code));
  }, [slug, available]);

  // the page prefixes heading ids with "user-content-" (MarkdownBodyView), so look for that first
  const { hash } = useLocation();
  useEffect(() => {
    if (!lesson || !hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const el = document.getElementById(`user-content-${id}`) || document.getElementById(id);
    if (el) el.scrollIntoView({ block: "start" });
  }, [lesson, hash, lang]);

  if (available === false) return { state: "noServer", message: ta("noServer") };
  if (error) return { state: "failed", message: errorText(error) };
  if (!lesson) return { state: "loading" };
  return {
    state: "ready",
    ta,
    slug: lesson.slug,
    author: lesson.author,
    status: lesson.status,
    statusLabel: ta(lesson.status),
    canEdit: lesson.canEdit,
    title: (lang === "ru" && lesson.titleRu) || lesson.titleEn,
    text: lang === "ru" && lesson.bodyRu.trim() ? lesson.bodyRu : lesson.bodyEn,
  };
}
