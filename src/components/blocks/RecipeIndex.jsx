// Every recipe of the guide on one page, in the order of the tracks, each with a link to its lesson section.
// The list is built from the lessons (scripts/build-recipes-index.mjs) and loaded only on this page.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Spin } from "antd";
import { RobotOutlined } from "@ant-design/icons";
import { useSettings } from "../../app/settings.jsx";
import { LESSONS } from "../../content/tracks.js";
import { CodeBlock } from "../code/CodeTabs.jsx";

const T = {
  en: { from: "From the lesson", count: (n) => `${n} recipes` },
  ru: { from: "Из урока", count: (n) => `Рецептов: ${n}` },
};

export function RecipeIndex() {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  const [all, setAll] = useState(null);
  useEffect(() => {
    import("../../generated/recipes.json").then((m) => setAll(m.default));
  }, []);
  if (!all) return <Spin />;

  const order = new Map(LESSONS.map((l, i) => [l.slug, i]));
  const mine = all.filter((r) => r.lang === lang);
  const list = (mine.length ? mine : all.filter((r) => r.lang === "en"))
    .slice().sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99));

  return (
    <div className="ag-recipe-index">
      <p className="ag-recipe-index-count">{t.count(list.length)}</p>
      {list.map((r) => {
        const lesson = LESSONS.find((l) => l.slug === r.slug);
        return (
          <section key={`${r.slug}-${r.anchor}`} className="ag-recipe">
            <div className="ag-recipe-head">
              <RobotOutlined /> <b>{lesson ? lesson.title[lang] : r.lesson}</b>
              <span>{t.from}: <Link to={`/learn/${r.slug}#${r.anchor}`}>{r.title}</Link></span>
            </div>
            <CodeBlock text={r.text} syntax="text" file={r.file} />
          </section>
        );
      })}
    </div>
  );
}
