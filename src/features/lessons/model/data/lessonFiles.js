import { lazy } from "react";

// Lesson files: src/content/lessons/<slug>/en.mdx and ru.mdx, and for a lesson with an OpenCode version also
// en.opencode.mdx and ru.opencode.mdx. Each is loaded only when opened.
const files = import.meta.glob("../../../../content/lessons/*/*.mdx");

const loaders = {}; // slug → { claude: { en, ru }, opencode: { en, ru } }
for (const [path, load] of Object.entries(files)) {
  const [, slug, lang, variant] = path.match(/\/lessons\/([^/]+)\/(en|ru)(?:\.(opencode))?\.mdx$/) || [];
  if (slug) ((loaders[slug] ||= {})[variant || "claude"] ||= {})[lang] = load;
}

const cache = new Map();

// The lesson component for a language and an agent. A lesson with no OpenCode version is the same for both agents;
// a missing translation falls back to English.
export function lessonComponent(slug, lang, agent = "claude") {
  const byAgent = loaders[slug];
  if (!byAgent) return null;
  const variant = agent === "opencode" && byAgent.opencode ? "opencode" : "claude";
  const byLang = byAgent[variant];
  const used = byLang[lang] ? lang : "en";
  if (!byLang[used]) return null;
  const key = `${slug}:${variant}:${used}`;
  if (!cache.has(key)) cache.set(key, lazy(byLang[used]));
  return { Component: cache.get(key), lang: used, variant };
}

export const hasLessonFile = (slug) => Boolean(loaders[slug]);
// Whether a lesson has its own OpenCode version.
export const hasOpenCodeVersion = (slug) => Boolean(loaders[slug]?.opencode);
