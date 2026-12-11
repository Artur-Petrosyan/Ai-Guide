// Inserts the "In short" block and the "Examples: how to and how not to" section into a lesson.
// node scripts/lessons/insert-examples.mjs <slug> <lang> <snippet.mdx>
// The snippet holds the <InShort>…</InShort> block, a line "@@EXAMPLES@@", then the "## Examples… [#examples]" section.
// InShort goes right after </Intro>; the examples go before the lesson's second "## " heading (after the "what it is"
// section). Refuses to run twice on the same file.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [slug, lang, snippetPath] = process.argv.slice(2);
const file = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/lessons", slug, `${lang}.mdx`);
let text = readFileSync(file, "utf8");
if (text.includes("<InShort>") || text.includes("[#examples]")) throw new Error(`${slug}/${lang}: already has the block`);
const [inShort, examples] = readFileSync(snippetPath, "utf8").split(/^@@EXAMPLES@@\s*$/m).map((s) => s.trim());
if (!inShort.startsWith("<InShort>") || !examples.startsWith("## ")) throw new Error("bad snippet");

// MDX reads {…} in prose as a JavaScript expression: `${CLAUDE_PLUGIN_ROOT}` outside backticks crashes the page at
// runtime (the build still passes). Refuse such lines; inside code spans and fences they are fine.
let snippetFence = false;
const bare = `${inShort}\n${examples}`.split("\n").filter((line) => {
  if (/^\s*```/.test(line)) return !(snippetFence = !snippetFence) && false;
  return !snippetFence && /\$\{[A-Za-z_]/.test(line.replace(/`[^`]*`/g, ""));
});
if (bare.length) throw new Error(`\${…} outside backticks (wrap it in \`…\`):\n${bare.join("\n")}`);

const introEnd = text.indexOf("</Intro>");
if (introEnd < 0) throw new Error("no </Intro>");
const afterIntro = introEnd + "</Intro>".length;
text = `${text.slice(0, afterIntro)}\n\n${inShort}${text.slice(afterIntro)}`;

// the second "## " heading outside code fences
let inFence = false, count = 0, pos = -1, offset = 0;
for (const line of text.split("\n")) {
  if (/^```/.test(line)) inFence = !inFence;
  if (!inFence && /^## /.test(line) && ++count === 2) { pos = offset; break; }
  offset += line.length + 1;
}
if (pos < 0) throw new Error("no second ## heading");
text = `${text.slice(0, pos)}${examples}\n\n${text.slice(pos)}`;
writeFileSync(file, text);
console.log(`${slug}/${lang}: inserted (${examples.split("\n").length} lines of examples)`);
