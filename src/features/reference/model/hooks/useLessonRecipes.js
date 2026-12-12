import { useEffect, useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { RECIPE_CHECKS } from "../data/recipeChecks.js";

const LABELS = {
  en: {
    title: "Recipe for Claude",
    hint: "Copy it, fill in the [brackets], send it to Claude Code in your project.",
    copy: "Copy the recipe", copied: "Copied", show: "Show the text", hide: "Hide the text",
    section: "Its section in this lesson", checked: "Checked in practice", stale: "Text changed since its check",
    review: "Already have one?", reviewCopy: "Copy the review recipe", reviewAll: "All review recipes",
    reviewHint: "checks what you have against the same requirements",
  },
  ru: {
    title: "Рецепт для Claude",
    hint: "Скопируйте, заполните [скобки] и отправьте в Claude Code в своём проекте.",
    copy: "Скопировать рецепт", copied: "Скопировано", show: "Показать текст", hide: "Скрыть текст",
    section: "Его раздел в этом уроке", checked: "Проверено на деле", stale: "Текст изменён после проверки",
    review: "Уже есть готовый?", reviewCopy: "Скопировать рецепт-проверку", reviewAll: "Все рецепты-проверки",
    reviewHint: "проверяет то, что есть, по тем же требованиям",
  },
};

// The lesson's recipes for the card at the top of the page: each build recipe (with its lab check) and, if there is
// one, the review recipe made from it. Built from the same index as the recipes page (scripts/build-recipes-index.mjs),
// so the card and the lesson's own section always show the same text.
export default function useLessonRecipes(slug) {
  const { lang } = useSettings();
  const labels = LABELS[lang] || LABELS.en;
  const [all, setAll] = useState(null);
  const [open, setOpen] = useState(null); // the key whose text is shown
  const [copied, setCopied] = useState(null);
  useEffect(() => {
    import("../../../../generated/recipes.json").then((m) => setAll(m.default));
  }, []);
  useEffect(() => {
    setOpen(null);
    setCopied(null);
  }, [slug, lang]);
  if (!all) return { recipes: [] };

  const mine = all.filter((r) => r.slug === slug);
  const inLang = (list) => (list.some((r) => r.lang === lang) ? list.filter((r) => r.lang === lang) : list.filter((r) => r.lang === "en"));
  const enHash = new Map(mine.filter((r) => r.lang === "en").map((r) => [`${r.slug}-${r.anchor}`, r.hash]));
  const checkOf = (key) => {
    const c = RECIPE_CHECKS[key];
    return c ? { date: c.checked, stale: c.hash !== enHash.get(key) } : null;
  };
  const copy = (key, text) => {
    const done = () => {
      setCopied(key);
      setTimeout(() => setCopied((k) => (k === key ? null : k)), 1800);
    };
    // where the clipboard isn't allowed, show the text: its own Copy button selects it for Ctrl+C
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => setOpen(key));
    else setOpen(key);
  };
  const item = (r) => {
    const key = `${r.slug}-${r.anchor}`;
    return {
      key, title: r.title, file: r.file, text: r.text, check: checkOf(key),
      open: open === key, copied: copied === key,
      onToggle: () => setOpen((k) => (k === key ? null : key)),
      onCopy: () => copy(key, r.text),
    };
  };
  const build = inLang(mine.filter((r) => !r.kind)).map((r) => ({ ...item(r), href: `#${r.anchor}` }));
  const review = inLang(mine.filter((r) => r.kind === "review")).map(item)[0] || null;
  return { labels, recipes: build, review };
}
