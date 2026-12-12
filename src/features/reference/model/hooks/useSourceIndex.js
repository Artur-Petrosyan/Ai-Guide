import { useEffect, useMemo, useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { LESSONS, lessonTitle } from "../../../lessons/model/data/tracks.js";
import { SOURCES } from "../../../lessons/model/data/sources.js";

const LABELS = {
  en: { checked: "checked", filter: "Filter by title or address", total: (n, p) => `${n} sources from ${p} publishers` },
  ru: { checked: "проверено", filter: "Фильтр по названию или адресу", total: (n, p) => `Источников: ${n}, издателей: ${p}` },
};
// Official sources first, then the rest in alphabetical order.
const ORDER = ["Claude Platform docs", "Claude Code docs", "Anthropic", "Anthropic guide", "MCP docs", "MCP SDK docs", "Agent Skills", "GitHub", "PyPI"];

// Every source the lessons rely on, grouped by publisher, each with the date it was checked and the lessons that use
// it (scripts/build-source-usage.mjs), filtered by the reader's words.
export default function useSourceIndex() {
  const { lang, agent } = useSettings();
  const labels = LABELS[lang] || LABELS.en;
  const [usage, setUsage] = useState(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    import("../../../../generated/source-usage.json").then((m) => setUsage(m.default));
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

  if (!usage) return { loading: true };
  const titleOf = (slug) => { const l = LESSONS.find((x) => x.slug === slug); return l ? lessonTitle(l, lang, agent) : slug; };
  const total = groups.reduce((n, [, items]) => n + items.length, 0);
  return {
    loading: false,
    labels,
    totalLabel: labels.total(total, groups.length),
    onQueryChange: setQuery,
    groups: groups.map(([publisher, items]) => ({
      publisher,
      sources: items.map((s) => ({ ...s, lessons: (usage[s.id] || []).map((slug) => ({ slug, title: titleOf(slug) })) })),
    })),
  };
}
