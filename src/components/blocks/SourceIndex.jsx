// Every source the lessons rely on, grouped by publisher, each with the date it was checked and the lessons that use it.
// The registry is content/sources.js; which lessons use what is built by scripts/build-source-usage.mjs.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Input, Spin } from "antd";
import { useSettings } from "../../app/settings.jsx";
import { LESSONS } from "../../content/tracks.js";
import { SOURCES } from "../../content/sources.js";

const T = {
  en: { checked: "checked", filter: "Filter by title or address", total: (n, p) => `${n} sources from ${p} publishers` },
  ru: { checked: "проверено", filter: "Фильтр по названию или адресу", total: (n, p) => `Источников: ${n}, издателей: ${p}` },
};
// Official sources first, then the rest in alphabetical order.
const ORDER = ["Claude Platform docs", "Claude Code docs", "Anthropic", "Anthropic guide", "MCP docs", "MCP SDK docs", "Agent Skills", "GitHub", "PyPI"];

export function SourceIndex() {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  const [usage, setUsage] = useState(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    import("../../generated/source-usage.json").then((m) => setUsage(m.default));
  }, []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map();
    for (const [id, s] of Object.entries(SOURCES)) {
      if (q && !`${s.title} ${s.url}`.toLowerCase().includes(q)) continue;
      if (!map.has(s.publisher)) map.set(s.publisher, []);
      map.get(s.publisher).push({ id, ...s });
    }
    const rank = (p) => (ORDER.includes(p) ? ORDER.indexOf(p) : ORDER.length);
    return [...map.entries()]
      .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
      .map(([publisher, items]) => [publisher, items.sort((a, b) => a.title.localeCompare(b.title))]);
  }, [query]);

  if (!usage) return <Spin />;
  const title = (slug) => LESSONS.find((l) => l.slug === slug)?.title[lang] || slug;
  const total = groups.reduce((n, [, items]) => n + items.length, 0);

  return (
    <div className="ag-source-index">
      <Input.Search allowClear placeholder={t.filter} onChange={(e) => setQuery(e.target.value)} style={{ maxWidth: 420 }} />
      <p className="ag-source-index-count">{t.total(total, groups.length)}</p>
      {groups.map(([publisher, items]) => (
        <section key={publisher}>
          <h3>{publisher} <span className="ag-source-index-n">{items.length}</span></h3>
          <ul>
            {items.map((s) => (
              <li key={s.id}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
                <span className="ag-source-index-meta">{t.checked} {s.checked}</span>
                <span className="ag-source-index-lessons">
                  {(usage[s.id] || []).map((slug) => <Link key={slug} to={`/learn/${slug}`}>{title(slug)}</Link>)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
