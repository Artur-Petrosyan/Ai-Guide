import { useEffect, useRef } from "react";
import { useLocation, useParams } from "react-router";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { lessonComponent } from "../data/lessonFiles.js";
import { LESSONS, lessonBySlug } from "../data/tracks.js";
import { tocItems } from "../utils/tocItems.js";
import useHeadings from "./useHeadings.js";

// One lesson page: the lesson from the address, its file in the reader's language (English if there is no
// translation), the table of contents, the previous and next lessons, and the jump to #section in the address.
export default function useLessonPage() {
  const { slug } = useParams();
  const { lang, t } = useTexts();
  const articleRef = useRef(null);
  const lesson = lessonBySlug(slug);
  const loaded = lesson && lesson.status === "ready" ? lessonComponent(slug, lang) : null;
  const headings = useHeadings(articleRef, `${slug}:${lang}`);
  const { hash } = useLocation();

  // open at the section from the address (#flow), once the lesson's headings exist
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) el.scrollIntoView({ block: "start" });
  }, [hash, headings]);

  if (!lesson) return { found: false };
  const i = LESSONS.findIndex((l) => l.slug === slug);
  const neighbour = (l) => (l ? { slug: l.slug, title: l.title[lang] } : null);
  return {
    found: true,
    slug,
    articleKey: `${slug}:${lang}`,
    articleRef,
    t,
    title: lesson.title[lang],
    trackTitle: lesson.track.title[lang],
    course: lesson.course || null,
    status: lesson.status,
    from: lesson.from || null,
    Body: loaded?.Component || null,
    fallback: Boolean(loaded && loaded.lang !== lang),
    prev: neighbour(LESSONS[i - 1]),
    next: neighbour(LESSONS[i + 1]),
    // a wide lesson (a large demo) takes the whole width: no "On this page"
    wide: Boolean(lesson.wide),
    toc: lesson.wide ? null : tocItems(headings),
  };
}
