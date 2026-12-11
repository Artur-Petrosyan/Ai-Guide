// /community — published lessons by the guide's authors; /community/:slug — one of them.
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { Alert, Empty, Spin, Typography } from "antd";
import { api } from "../../app/api.js";
import { useAuth } from "../../app/auth.jsx";
import { useSettings } from "../../app/settings.jsx";
import { MarkdownView } from "../../components/community/MarkdownView.jsx";
import { errorText, ta } from "../../i18n/accountUi.js";
import { StatusTag, when } from "./StatusTag.jsx";

const titleOf = (l, lang) => (lang === "ru" && l.titleRu) || l.titleEn;

export function CommunityListPage() {
  const { lang } = useSettings();
  const { available } = useAuth();
  const [lessons, setLessons] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (available) api("GET", "/lessons").then((d) => setLessons(d.lessons), (e) => setError(e.code));
  }, [available]);

  return (
    <div className="ag-page">
      <Typography.Title level={1}>{ta(lang, "community")}</Typography.Title>
      <Typography.Paragraph type="secondary">{ta(lang, "communityLead")}</Typography.Paragraph>
      {available === false && <Alert type="info" showIcon title={ta(lang, "noServer")} />}
      {error && <Alert type="error" showIcon title={errorText(lang, error)} />}
      {available && !lessons && !error && <Spin />}
      {lessons && !lessons.length && <Empty description={ta(lang, "communityEmpty")} />}
      {lessons?.length > 0 && (
        <ul className="ag-community-list">
          {lessons.map((l) => (
            <li key={l.slug}>
              <Link to={`/community/${l.slug}`}>{titleOf(l, lang)}</Link>
              <Typography.Text type="secondary">{ta(lang, "by")} {l.author} · {when(l.publishedAt, lang)}</Typography.Text>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CommunityLessonPage() {
  const { lang } = useSettings();
  const { slug } = useParams();
  const { available } = useAuth();
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    setLesson(null);
    setError(null);
    if (available) api("GET", `/lessons/${slug}`).then((d) => setLesson(d.lesson), (e) => setError(e.code));
  }, [slug, available]);

  // open at the section from the address (#section, as the search links): the page prefixes heading ids with
  // "user-content-" (MarkdownView), so look for that first
  const { hash } = useLocation();
  useEffect(() => {
    if (!lesson || !hash) return;
    const id = decodeURIComponent(hash.slice(1));
    const el = document.getElementById(`user-content-${id}`) || document.getElementById(id);
    if (el) el.scrollIntoView({ block: "start" });
  }, [lesson, hash, lang]);

  if (available === false) return <div className="ag-page"><Alert type="info" showIcon title={ta(lang, "noServer")} /></div>;
  if (error) return <div className="ag-page"><Alert type="error" showIcon title={errorText(lang, error)} /></div>;
  if (!lesson) return <Spin style={{ display: "block", margin: "64px auto" }} />;
  const body = (lang === "ru" && lesson.bodyRu.trim()) ? lesson.bodyRu : lesson.bodyEn;
  return (
    <article className="ag-page">
      <Typography.Text type="secondary">
        <Link to="/community">{ta(lang, "community")}</Link> · {ta(lang, "by")} {lesson.author}
        {lesson.status !== "published" && <> · <StatusTag status={lesson.status} lang={lang} /></>}
        {lesson.canEdit && <> · <Link to={`/studio/${lesson.slug}`}>{ta(lang, "edit")}</Link></>}
      </Typography.Text>
      <Typography.Title level={1} style={{ marginTop: 8 }}>{titleOf(lesson, lang)}</Typography.Title>
      <MarkdownView text={body} />
    </article>
  );
}
