import { api } from "../../../../shared/model/utils/apiClient.js";
import { processTerm } from "./searchTerms.js";

// Full-text search over every lesson section (index: scripts/build-search-index.mjs). MiniSearch and the index load
// on first use. When the site runs with its server, published lessons by authors are added to the same index:
// fetched from /api/search/lessons, cut into sections in the browser the way the guide's lessons are cut at build
// time (searchSections.js), and fetched again when they are more than a minute old.
let engine = null;
let tokenizer = null;

export function loadEngine() {
  engine ||= Promise.all([import("minisearch"), import("../../../../generated/search-index.json")]).then(
    ([{ default: MiniSearch }, { default: docs }]) => {
      const ms = new MiniSearch({
        fields: ["title", "lesson", "text"],
        storeFields: ["slug", "lang", "agent", "anchor", "lesson", "title", "text", "status"],
        processTerm,
        searchOptions: { boost: { title: 3, lesson: 2 }, prefix: true, fuzzy: 0.2, combineWith: "AND" },
      });
      ms.addAll(docs);
      tokenizer = MiniSearch.getDefault("tokenize");
      return ms;
    },
  );
  return engine;
}

// MiniSearch's tokenizer, once the engine has loaded.
export const tokenize = (text) => tokenizer(text);

const FRESH_MS = 60_000;
const community = { at: 0, ids: [], loading: null };

// One entry per lesson and one per # or ## section, in both languages; Russian falls back to English, as on the page.
export function communityDocs(lessons, markdownSections) {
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

export function loadCommunity(ms) {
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
