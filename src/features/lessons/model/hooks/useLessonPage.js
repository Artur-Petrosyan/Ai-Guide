import { useEffect, useRef } from "react";
import { useLocation, useParams } from "react-router";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { lessonComponent } from "../data/lessonFiles.js";
import { LESSONS, lessonBySlug, lessonTitle } from "../data/tracks.js";
import { tocItems } from "../utils/tocItems.js";
import useHeadings from "./useHeadings.js";

// One lesson page: the lesson from the address, its file in the reader's language (English if there is no
// translation) and for the reader's coding agent (a lesson without an OpenCode version is the same for both), the table of contents, the previous and next lessons, and the jump to #section in the address.
export default function useLessonPage() {
  const { slug } = useParams();
  const { lang, t } = useTexts();
  const { agent } = useSettings();
  const articleRef = useRef(null);
  const lesson = lessonBySlug(slug);
  const loaded = lesson && lesson.status === "ready" ? lessonComponent(slug, lang, agent) : null;
  const version = `${slug}:${loaded?.variant || "claude"}:${lang}`;
  const headings = useHeadings(articleRef, version);
  const { hash } = useLocation();

  // open at the section from the address (#flow), once the lesson's headings exist
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) el.scrollIntoView({ block: "start" });
  }, [hash, headings]);

  if (!lesson) return { found: false };
  const i = LESSONS.findIndex((l) => l.slug === slug);
  const neighbour = (l) => (l ? { slug: l.slug, title: lessonTitle(l, lang, agent) } : null);
  return {
    found: true,
    slug,
    articleKey: version,
    articleRef,
    t,
    title: lessonTitle(lesson, lang, agent),
    trackTitle: lesson.track.title[lang],
    course: lesson.course || null,
    status: lesson.status,
    from: lesson.from || null,
    Body: loaded?.Component || null,
    fallback: Boolean(loaded && loaded.lang !== lang),
    // in OpenCode mode, a lesson about a product only Claude has says so
    agentNote: agent === "opencode" && lesson.claudeOnly ? t("claudeOnlyNote") : null,
    prev: neighbour(LESSONS[i - 1]),
    next: neighbour(LESSONS[i + 1]),
    // a wide lesson (a large demo) takes the whole width: no "On this page"
    wide: Boolean(lesson.wide),
    toc: lesson.wide ? null : tocItems(headings),
  };
}
