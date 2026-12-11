import { lazy } from "react";

// Lesson files: src/content/lessons/<slug>/en.mdx and ru.mdx. Each is loaded only when opened.
const files = import.meta.glob("../../../../content/lessons/*/*.mdx");

const loaders = {};
for (const [path, load] of Object.entries(files)) {
  const [, slug, lang] = path.match(/\/lessons\/([^/]+)\/(en|ru)\.mdx$/) || [];
  if (slug) (loaders[slug] ||= {})[lang] = load;
}

const cache = new Map();

// The lesson component for a language; falls back to English if that translation doesn't exist yet.
export function lessonComponent(slug, lang) {
  const byLang = loaders[slug];
  if (!byLang) return null;
  const used = byLang[lang] ? lang : "en";
  const key = `${slug}:${used}`;
  if (!cache.has(key)) cache.set(key, lazy(byLang[used]));
  return { Component: cache.get(key), lang: used };
}

export const hasLessonFile = (slug) => Boolean(loaders[slug]);
