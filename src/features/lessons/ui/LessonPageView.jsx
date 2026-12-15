import { Suspense } from "react";
import { Link } from "react-router";
import { Alert, Breadcrumb, Skeleton } from "antd";
import PrevNextView from "./PrevNextView.jsx";
import TocView from "./TocView.jsx";

// A lesson: breadcrumbs, title, the lesson body (or a note that it is still planned),
// the previous and next lessons, and the table of contents. body: the lesson's content element (the controller
// gives it the lesson blocks). recipes: the "Recipe for Claude" card, shown first when the lesson has one.
const LessonPageView = ({ articleKey, articleRef, t, title, trackTitle, status, body, fallback, agentNote, prev, next, toc, wide, recipes }) => (
  <div className={wide ? "ag-lesson-grid ag-lesson-wide" : "ag-lesson-grid"}>
    <article ref={articleRef} className="ag-prose" key={articleKey}>
      <Breadcrumb
        className="ag-crumbs"
        items={[{ title: <Link to="/">{t("home")}</Link> }, { title: trackTitle }, { title }]}
      />
      <h1>{title}</h1>
      {fallback && <Alert type="info" showIcon title={t("ruFallback")} style={{ marginBottom: 16 }} />}
      {agentNote && <Alert type="info" showIcon title={agentNote} style={{ marginBottom: 16 }} />}
      {recipes}
      {body ? (
        <Suspense fallback={<Skeleton active paragraph={{ rows: 8 }} />}>{body}</Suspense>
      ) : (
        <Alert type="info" showIcon title={t(status)} description={t("plannedNote")} />
      )}
      <PrevNextView prev={prev} next={next} />
    </article>
    <TocView items={toc} title={t("onThisPage")} />
  </div>
);

export default LessonPageView;
