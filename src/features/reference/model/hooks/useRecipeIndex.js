import { useEffect, useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { LESSONS } from "../../../lessons/model/data/tracks.js";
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

// Every recipe of the guide, in the order of the tracks, in the reader's language (English where a lesson has no
// Russian recipe), each with how it was checked in practice (model/data/recipeChecks.js). The list is built from the
// lessons (scripts/build-recipes-index.mjs) and loaded only here.
export default function useRecipeIndex() {
  const { lang } = useSettings();
  const [all, setAll] = useState(null);
  useEffect(() => {
    import("../../../../generated/recipes.json").then((m) => setAll(m.default));
  }, []);
  if (!all) return { loading: true };

  const labels = LABELS[lang] || LABELS.en;
  const order = new Map(LESSONS.map((l, i) => [l.slug, i]));
  const mine = all.filter((r) => r.lang === lang);
  // the check was run on the English text; a Russian recipe is its translation
  const enHash = new Map(all.filter((r) => r.lang === "en").map((r) => [`${r.slug}-${r.anchor}`, r.hash]));
  const recipes = (mine.length ? mine : all.filter((r) => r.lang === "en"))
    .slice()
    .sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99))
    .map((r) => {
      const lesson = LESSONS.find((l) => l.slug === r.slug);
      const key = `${r.slug}-${r.anchor}`;
      const entry = RECIPE_CHECKS[key];
      const text = entry && (entry[lang] || entry.en);
      return {
        key,
        lesson: lesson ? lesson.title[lang] : r.lesson,
        section: r.title,
        href: `/learn/${r.slug}#${r.anchor}`,
        file: r.file,
        text: r.text,
        check: text ? { date: entry.checked, stale: entry.hash !== enHash.get(key), ...text } : null,
      };
    });
  const checked = recipes.filter((r) => r.check && !r.check.stale).length;
  return { loading: false, recipes, labels, countLabel: labels.count(recipes.length, checked) };
}
