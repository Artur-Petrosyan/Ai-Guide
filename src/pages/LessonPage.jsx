import { Suspense, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { MDXProvider } from "@mdx-js/react";
import { Alert, Anchor, Breadcrumb, Button, Skeleton, Space, Tag, Typography } from "antd";
import { ArrowLeftOutlined, ArrowRightOutlined } from "@ant-design/icons";
import { useSettings } from "../app/settings.jsx";
import { t } from "../i18n/ui.js";
import { LESSONS, lessonBySlug } from "../content/tracks.js";
import { lessonComponent } from "../content/lessons.js";
import { mdxComponents } from "../components/mdx/mdxComponents.jsx";
import { NotFound } from "./NotFound.jsx";

// Table of contents from the lesson's h2/h3 (ids come from rehype-slug). Rebuilt when the article changes.
function useHeadings(ref, key) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = () =>
      setItems(
        [...el.querySelectorAll("h2[id], h3[id]")].map((h) => ({
          key: h.id,
          href: `#${h.id}`,
          title: h.firstChild?.textContent || h.textContent,
          level: h.tagName === "H2" ? 2 : 3,
        })),
      );
    read();
    const obs = new MutationObserver(read);
    obs.observe(el, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [ref, key]);
  return items;
}

function Toc({ headings, lang }) {
  if (headings.length < 2) return null;
  // Anchor items: h3 nested under the previous h2
  const items = [];
  for (const h of headings) {
    const node = { key: h.key, href: h.href, title: h.title };
    if (h.level === 3 && items.length) (items.at(-1).children ||= []).push(node);
    else items.push(node);
  }
  return (
    <aside className="ag-toc" aria-label={t(lang, "onThisPage")}>
      <div className="ag-toc-title">{t(lang, "onThisPage")}</div>
      <Anchor items={items} targetOffset={80} affix={false} />
    </aside>
  );
}

function PrevNext({ slug, lang }) {
  const i = LESSONS.findIndex((l) => l.slug === slug);
  const prev = LESSONS[i - 1];
  const next = LESSONS[i + 1];
  return (
    <nav className="ag-prevnext">
      {prev ? (
        <Link to={`/learn/${prev.slug}`}>
          <Button icon={<ArrowLeftOutlined />}>{prev.title[lang]}</Button>
        </Link>
      ) : <span />}
      {next && (
        <Link to={`/learn/${next.slug}`}>
          <Button className="ag-next" type="primary" ghost icon={<ArrowRightOutlined />} iconPlacement="end">{next.title[lang]}</Button>
        </Link>
      )}
    </nav>
  );
}

export function LessonPage() {
  const { slug } = useParams();
  const { lang } = useSettings();
  const article = useRef(null);
  const lesson = lessonBySlug(slug);
  const loaded = lesson && lesson.status === "ready" ? lessonComponent(slug, lang) : null;
  const headings = useHeadings(article, `${slug}:${lang}`);
  const { hash } = useLocation();

  // open at the section from the address (#flow), once the lesson's headings exist
  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) el.scrollIntoView({ block: "start" });
  }, [hash, headings]);

  if (!lesson) return <NotFound />;
  const Body = loaded?.Component;

  return (
    <div className="ag-lesson-grid">
      <article ref={article} className="ag-prose" key={`${slug}:${lang}`}>
        <Breadcrumb
          className="ag-crumbs"
          items={[{ title: <Link to="/">{t(lang, "home")}</Link> }, { title: lesson.track.title[lang] }, { title: lesson.title[lang] }]}
        />
        <h1>{lesson.title[lang]}</h1>
        {lesson.course && (
          <Space size={6} style={{ marginBottom: 16 }}>
            <Tag color="blue">{t(lang, "course")} {lesson.course}</Tag>
          </Space>
        )}
        {loaded && loaded.lang !== lang && <Alert type="info" showIcon title={t(lang, "ruFallback")} style={{ marginBottom: 16 }} />}
        {Body ? (
          <MDXProvider components={mdxComponents}>
            <Suspense fallback={<Skeleton active paragraph={{ rows: 8 }} />}>
              <Body />
            </Suspense>
          </MDXProvider>
        ) : (
          <Alert
            type={lesson.status === "moving" ? "warning" : "info"}
            showIcon
            title={t(lang, lesson.status)}
            description={
              <>
                <p style={{ margin: "4px 0" }}>{t(lang, lesson.status === "moving" ? "movingNote" : "plannedNote")}</p>
                {lesson.from && (
                  <Typography.Text type="secondary">
                    {t(lang, "from")}: <code>{lesson.from}</code>
                  </Typography.Text>
                )}
              </>
            }
          />
        )}
        <PrevNext slug={slug} lang={lang} />
      </article>
      <Toc headings={headings} lang={lang} />
    </div>
  );
}
