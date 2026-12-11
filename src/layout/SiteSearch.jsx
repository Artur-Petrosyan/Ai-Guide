import { useEffect, useRef, useState } from "react";
import { AutoComplete } from "antd";
import { SearchOutlined, TeamOutlined } from "@ant-design/icons";
import { api } from "../app/api.js";
import { t } from "../i18n/ui.js";
import { StatusDot } from "./StatusDot.jsx";
import { buildQuery, processTerm } from "./searchTerms.js";

// Full-text search over every lesson section in the current language (index: scripts/build-search-index.mjs).
// MiniSearch and the index load on first use. When the site runs with its server, published lessons by authors are
// added to the same index: fetched from /api/search/lessons, cut into sections in the browser the way the guide’s
// lessons are cut at build time (searchSections.js), and fetched again when they are more than a minute old.
let engine = null;
let tokenize = null;
function loadEngine() {
  engine ||= Promise.all([import("minisearch"), import("../generated/search-index.json")]).then(
    ([{ default: MiniSearch }, { default: docs }]) => {
      const ms = new MiniSearch({
        fields: ["title", "lesson", "text"],
        storeFields: ["slug", "lang", "anchor", "lesson", "title", "text", "status"],
        processTerm,
        searchOptions: { boost: { title: 3, lesson: 2 }, prefix: true, fuzzy: 0.2, combineWith: "AND" },
      });
      ms.addAll(docs);
      tokenize = MiniSearch.getDefault("tokenize");
      return ms;
    },
  );
  return engine;
}

const FRESH_MS = 60_000;
const community = { at: 0, ids: [], loading: null };

// One entry per lesson and one per # or ## section, in both languages; Russian falls back to English, as on the page.
function communityDocs(lessons, markdownSections) {
  const docs = [];
  const seen = new Set();
  for (const l of lessons) {
    for (const lang of ["en", "ru"]) {
      const lesson = (lang === "ru" && l.titleRu) || l.titleEn;
      const body = lang === "ru" && l.bodyRu.trim() ? l.bodyRu : l.bodyEn;
      const base = { slug: l.slug, lang, lesson, status: "community" };
      const [first, ...rest] = markdownSections(body);
      const intro = first && !first.anchor ? first.text : "";
      docs.push({ ...base, id: `community:${l.slug}:${lang}:`, anchor: "", title: lesson, text: intro });
      for (const s of first && first.anchor ? [first, ...rest] : rest) {
        const id = `community:${l.slug}:${lang}:${s.anchor}`;
        if (!s.anchor || seen.has(id)) continue;
        seen.add(id);
        docs.push({ ...base, id, anchor: s.anchor, title: s.title, text: s.text });
      }
    }
  }
  return docs;
}

function loadCommunity(ms) {
  if (community.loading) return community.loading;
  if (Date.now() - community.at < FRESH_MS) return Promise.resolve();
  community.loading = Promise.all([api("GET", "/search/lessons"), import("./searchSections.js")])
    .then(([{ lessons }, { markdownSections }]) => {
      const docs = communityDocs(lessons, markdownSections);
      ms.discardAll(community.ids.filter((id) => ms.has(id)));
      ms.addAll(docs);
      community.ids = docs.map((d) => d.id);
      community.at = Date.now();
    })
    .catch(() => {}) // the server is away: search the guide alone, and try again next time
    .finally(() => {
      community.loading = null;
    });
  return community.loading;
}

function snippet(text, terms) {
  if (!text) return "";
  const low = text.toLowerCase();
  let i = -1;
  for (const term of terms) {
    i = low.indexOf(term.toLowerCase());
    if (i !== -1) break;
  }
  const start = Math.max(0, i - 40);
  const s = (start ? "…" : "") + text.slice(start, start + 140) + (start + 140 < text.length ? "…" : "");
  if (!terms.length) return s;
  const re = new RegExp(`(${terms.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "gi");
  return s.split(re).map((part, k) => (k % 2 ? <mark key={k}>{part}</mark> : part));
}

export function SiteSearch({ lang, community: withCommunity, onPick }) {
  const [value, setValue] = useState("");
  const [options, setOptions] = useState([]);
  const input = useRef(null);

  // "/" focuses the search, as in the handbooks
  useEffect(() => {
    const onKey = (e) => {
      const el = e.target instanceof Element ? e.target : null; // the target can be the document itself
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !el?.closest("input, textarea, select, [contenteditable]")) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const q = value.trim();
    if (!q) {
      setOptions([]);
      return undefined;
    }
    let live = true;
    loadEngine().then(async (ms) => {
      if (withCommunity) await loadCommunity(ms);
      if (!live) return;
      const hits = ms.search(buildQuery(q, tokenize), { filter: (r) => r.lang === lang }).slice(0, 12);
      setOptions(
        hits.map((h) => ({
          value: h.id,
          target: `/${h.status === "community" ? "community" : "learn"}/${h.slug}${h.anchor ? `#${h.anchor}` : ""}`,
          label: (
            <div className="ag-hit">
              <div className="ag-hit-where">
                {h.status === "community" ? <TeamOutlined className="ag-hit-icon" /> : <StatusDot status={h.status} />} {h.lesson}
                {h.anchor ? ` › ${h.title}` : ""}
                {h.status === "community" && <span className="ag-hit-kind">{t(lang, "communityHit")}</span>}
              </div>
              {h.text && <div className="ag-hit-snip">{snippet(h.text, h.terms)}</div>}
            </div>
          ),
        })),
      );
    });
    return () => {
      live = false;
    };
  }, [value, lang, withCommunity]);

  return (
    <AutoComplete
      className="ag-search"
      options={options}
      value={value}
      onChange={setValue}
      onSelect={(_, option) => {
        setValue("");
        onPick(option.target);
      }}
      notFoundContent={value.trim() ? t(lang, "searchEmpty") : null}
      onFocus={() => loadEngine().then((ms) => withCommunity && loadCommunity(ms))}
      popupMatchSelectWidth={420}
      defaultActiveFirstOption
      ref={input}
      prefix={<SearchOutlined />}
      placeholder={t(lang, "search")}
      aria-label={t(lang, "search")}
      allowClear
    />
  );
}
