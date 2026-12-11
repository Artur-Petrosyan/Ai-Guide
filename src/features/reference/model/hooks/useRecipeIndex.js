import { useEffect, useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { LESSONS } from "../../../lessons/model/data/tracks.js";

const LABELS = {
  en: { from: "From the lesson", count: (n) => `${n} recipes` },
  ru: { from: "Из урока", count: (n) => `Рецептов: ${n}` },
};

// Every recipe of the guide, in the order of the tracks, in the reader's language (English where a lesson has no
// Russian recipe). The list is built from the lessons (scripts/build-recipes-index.mjs) and loaded only here.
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
  const recipes = (mine.length ? mine : all.filter((r) => r.lang === "en"))
    .slice()
    .sort((a, b) => (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99))
    .map((r) => {
      const lesson = LESSONS.find((l) => l.slug === r.slug);
      return {
        key: `${r.slug}-${r.anchor}`,
        lesson: lesson ? lesson.title[lang] : r.lesson,
        section: r.title,
        href: `/learn/${r.slug}#${r.anchor}`,
        file: r.file,
        text: r.text,
      };
    });
  return { loading: false, recipes, countLabel: labels.count(recipes.length), fromLabel: labels.from };
}
