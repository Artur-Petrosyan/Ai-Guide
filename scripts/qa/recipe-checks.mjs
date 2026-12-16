// npm run check:recipes — every recipe on the "Checked recipes" and "Review recipes" pages has a check, and that
// check was run on the recipe's current text (a review recipe's key is <slug>-review). A recipe whose text changed
// after its check fails here (and shows as out of date on the page): run it again, then update its entry in
// src/features/reference/model/data/recipeChecks.js.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildRecipesIndex } from "../build-recipes-index.mjs";
import { RECIPE_CHECKS } from "../../src/features/reference/model/data/recipeChecks.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
buildRecipesIndex();
const recipes = JSON.parse(readFileSync(join(ROOT, "src", "generated", "recipes.json"), "utf8")).filter((r) => r.lang === "en");

const problems = [];
// The fields to fill in ("Input: [...]") each start a line of their own, or the reader can't find them.
for (const r of JSON.parse(readFileSync(join(ROOT, "src", "generated", "recipes.json"), "utf8"))) {
  const glued = r.text.match(/\][.)]? +\p{Lu}[^\n[\]]{2,60}: ?\[/u);
  if (glued) problems.push(`${r.lang} ${r.key}: "${glued[0].slice(2)}" must start its own line`);
}
const keys = new Set();
for (const r of recipes) {
  const key = r.key;
  keys.add(key);
  const c = RECIPE_CHECKS[key];
  if (!c) problems.push(`${key}: no check — run the recipe and add an entry`);
  else if (c.hash !== r.hash) problems.push(`${key}: the text changed after its check (${c.hash} → ${r.hash}) — run it again`);
  else for (const lang of ["en", "ru"]) if (!c[lang]?.how || !c[lang]?.result) problems.push(`${key}: no "${lang}" how/result`);
}
for (const key of Object.keys(RECIPE_CHECKS)) if (!keys.has(key)) problems.push(`${key}: a check for a recipe that no longer exists`);

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${recipes.length} recipes: each has a check run on its current text`);
