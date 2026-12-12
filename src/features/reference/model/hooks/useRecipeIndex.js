import { useEffect, useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { LESSONS, lessonTitle } from "../../../lessons/model/data/tracks.js";
import { RECIPE_CHECKS } from "../data/recipeChecks.js";

const LABELS = {
  en: {
    from: "From the lesson",
    count: (n, checked) => `${n} recipes, ${checked} of them checked in practice`,
    checked: "Checked in practice",
    how: "How",
    result: "Result",
    limits: "Not checked",
    unchecked: "Not checked in practice yet",
    stale: "Checked on an earlier version of this text; it changed since and needs a new run",
  },
  ru: {
    from: "Из урока",
    count: (n, checked) => `Рецептов: ${n}, проверено на деле: ${checked}`,
    checked: "Проверено на деле",
    how: "Как",
    result: "Результат",
    limits: "Не проверено",
    unchecked: "На деле ещё не проверялся",
    stale: "Проверялась прежняя версия текста; с тех пор он изменился, нужен новый прогон",
  },
};

// What changes for OpenCode's recipes: they were checked in OpenCode against a stand-in for the model, not with a real one.
const OPENCODE_LABELS = {
  en: { checked: "Checked in OpenCode 2.5.1", count: (n, checked) => `${n} recipes, ${checked} of them checked in OpenCode` },
  ru: { checked: "Проверено в OpenCode 2.5.1", count: (n, checked) => `Рецептов: ${n}, проверено в OpenCode: ${checked}` },
};

// What changes for the review recipes: the count and the link to the recipe their requirements come from.
const REVIEW_LABELS = {
  en: { from: "Requirements from", count: (n, checked) => `${n} review recipes, ${checked} of them checked in practice` },
  ru: { from: "Требования из", count: (n, checked) => `Рецептов-проверок: ${n}, проверено на деле: ${checked}` },
};

// Every recipe of the guide for the reader's coding agent, in the order of the tracks, in the reader's language
// (English where a lesson has no Russian recipe), each with how it was checked in practice (model/data/recipeChecks.js). kind "review": the review
// recipes made from the build recipes' requirements instead. The list is built from the lessons
// (scripts/build-recipes-index.mjs) and loaded only here.
export default function useRecipeIndex(kind) {
  const { lang, agent } = useSettings();
  const [all, setAll] = useState(null);
  useEffect(() => {
    import("../../../../generated/recipes.json").then((m) => setAll(m.default));
  }, []);
  if (!all) return { loading: true };

  const review = kind === "review";
  const oc = agent === "opencode" ? OPENCODE_LABELS[lang] || OPENCODE_LABELS.en : {};
  // OpenCode's review recipes were not run: only the requirements they are made from were checked
  const ocReview = agent === "opencode" && review
    ? (lang === "ru"
      ? { checked: "Требования проверены в OpenCode 2.5.1", count: (k) => `Рецептов-проверок: ${k}; требования, из которых они собраны, проверены в OpenCode` }
      : { checked: "Requirements checked in OpenCode 2.5.1", count: (k) => `${k} review recipes; the requirements they are made from were checked in OpenCode` })
    : {};
  const labels = { ...(LABELS[lang] || LABELS.en), ...oc, ...(review ? REVIEW_LABELS[lang] || REVIEW_LABELS.en : {}), ...ocReview };
  const ofKind = all.filter((r) => (review ? r.kind === "review" : !r.kind) && r.agent === agent);
  // setting up a whole existing project is where most readers start, so that recipe goes first
  const FIRST = "choosing-setup";
  // reviews: what almost every project has comes first, then what only some build
  const REVIEW_ORDER = ["memory", "skills", "subagents", "hooks", "plugins", "mcp", "agent-sdk", "managed-agents", "patterns", "rag-for-agents"];
  const order = review
    ? new Map(REVIEW_ORDER.map((slug, i) => [slug, i]))
    : new Map(LESSONS.map((l, i) => [l.slug, i]));
  const mine = ofKind.filter((r) => r.lang === lang);
  // the check was run on the English text; a Russian recipe is its translation
  const enHash = new Map(ofKind.filter((r) => r.lang === "en").map((r) => [r.key, r.hash]));
  const recipes = (mine.length ? mine : ofKind.filter((r) => r.lang === "en"))
    .slice()
    .sort((a, b) => {
      const first = (r) => (r.key === FIRST || r.key === `opencode-${FIRST}` ? -1 : 0);
      return first(a) - first(b) || (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99);
    })
    .map((r) => {
      const lesson = LESSONS.find((l) => l.slug === r.slug);
      const key = r.key;
      const entry = RECIPE_CHECKS[key];
      const text = entry && (entry[lang] || entry.en);
      return {
        key,
        lesson: lesson ? lessonTitle(lesson, lang, agent) : r.lesson,
        section: review ? r.buildTitle : r.title,
        title: review ? r.title : null,
        href: `/learn/${r.slug}#${review ? r.buildAnchor : r.anchor}`,
        file: r.file,
        text: r.text,
        check: text ? { date: entry.checked, stale: entry.hash !== enHash.get(key), ...text } : null,
      };
    });
  const checked = recipes.filter((r) => r.check && !r.check.stale).length;
  return { loading: false, recipes, labels, countLabel: labels.count(recipes.length, checked) };
}
