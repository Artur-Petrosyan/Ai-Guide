// node --test scripts/qa/  — the search cuts a lesson by an author into sections whose ids are the ids the page
// gives its headings. The page renders Markdown with react-markdown: remark-parse, remark-gfm, remark-rehype,
// rehype-slug, rehype-sanitize (src/features/community/ui/MarkdownBodyView.jsx). The same pipeline runs here, and every
// # and ## heading it produces must have a section with the same id and text, in the same order.
import assert from "node:assert/strict";
import { test } from "node:test";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeSlug from "rehype-slug";
import rehypeSanitize from "rehype-sanitize";
import { toString } from "hast-util-to-string";
import { visit } from "unist-util-visit";
import { agentView, headingText, lessonSections, markdownSections } from "../../src/features/search/model/utils/searchSections.js";

const pipeline = unified().use(remarkParse).use(remarkGfm).use(remarkRehype).use(rehypeSlug).use(rehypeSanitize);

async function pageHeadings(md) {
  const tree = await pipeline.run(pipeline.parse(md));
  const out = [];
  visit(tree, "element", (n) => {
    if (n.tagName === "h1" || n.tagName === "h2") out.push({ id: String(n.properties.id).replace(/^user-content-/, ""), text: toString(n).trim() });
  });
  return out;
}

const LESSON = `Some words before the first heading.

# Hooks in CI: a *short* guide

## Run \`npm test\` before commit

Text with {braces} that stay.

## snake_case_names and __bold__ and _italic_

### A smaller heading inside

## Links: [the docs](https://example.com) and ![a picture](x.png)

## Повтор / Repeat

## Повтор / Repeat

## Повтор / Repeat ##

## <b>HTML</b> &amp; entities, ~~old~~ and \\*escaped\\*

\`\`\`md
## Not a heading: inside a code fence
\`\`\`

~~~
# Not a heading either
~~~

Underlined title
================

A paragraph.

Underlined second level
-----------------------

- a list item
---

    ## indented code, not a heading

## Emoji 🚀 and punctuation?!

##

## Last
`;

test("every # and ## heading on the page has a section with the same id and text", async () => {
  const page = await pageHeadings(LESSON);
  const sections = markdownSections(LESSON).filter((s) => s.title);
  assert.deepEqual(sections.map((s) => s.anchor), page.filter((h) => h.text).map((h) => h.id));
  assert.deepEqual(sections.map((s) => s.title), page.filter((h) => h.text).map((h) => h.text));
});

test("the text before the first heading belongs to the lesson; fenced code is left out; deeper headings stay in their section", () => {
  const [intro, ...rest] = markdownSections(LESSON);
  assert.equal(intro.anchor, "");
  assert.match(intro.text, /Some words before/);
  const run = rest.find((s) => s.anchor === "run-npm-test-before-commit");
  assert.match(run.text, /\{braces\}/); // Markdown keeps braces (MDX lessons drop {expressions})
  const snake = rest.find((s) => s.anchor.startsWith("snake_case_names"));
  assert.match(snake.text, /A smaller heading inside/);
  assert.ok(!rest.some((s) => /Not a heading/.test(s.title)));
  assert.ok(!rest.some((s) => /Not a heading/.test(s.text))); // fenced code is not searched, as in the guide’s lessons
  assert.ok(!rest.some((s) => /indented code/.test(s.title))); // indented code is never a heading (its text is searched)
});

test("heading text drops Markdown markers but keeps underscores inside words", () => {
  assert.equal(headingText("Run `npm test` **now**"), "Run npm test now");
  assert.equal(headingText("my_var_name and _this_"), "my_var_name and this");
  assert.equal(headingText("[docs](https://x.y) &amp; <i>more</i>"), "docs & more");
});

test("the guide's own lessons still use [#id] and ## only", () => {
  const s = lessonSections("Intro\n\n## How it works [#flow]\n\nText\n\n### Detail\n\n## Second\n");
  assert.deepEqual(s.map((x) => x.anchor), ["", "flow", "second"]);
  assert.match(s[1].text, /Detail/);
});

test("a shared lesson shows each agent's reader only their own parts", () => {
  const src = 'Both\n\n<OnlyAgent agent="claude">\n\n## In Claude Code [#in-agent]\n\nHooks\n\n</OnlyAgent>\n<OnlyAgent agent="opencode">\n\n## In OpenCode [#in-agent]\n\nPlugins\n\n</OnlyAgent>\n\n## After [#after]\n\n```mdx\n<OnlyAgent agent="claude">kept</OnlyAgent>\n```\n';
  const titles = (agent) => lessonSections(agentView(src, agent)).map((s) => s.title);
  assert.deepEqual(titles("claude"), ["", "In Claude Code", "After"]);
  assert.deepEqual(titles("opencode"), ["", "In OpenCode", "After"]);
  assert.match(agentView(src, "opencode"), /agent="claude">kept</); // code fences stay as written
});

test("a code fence ends only at a line of as many backticks, so the sections after it are found", () => {
  const src = "## One [#one]\n\n```markdown\n---\nname: x\n---\n## Not a section\n```!\ngit status\n```\n\n## Two [#two]\n\n````text\n```js\n## Not a section either\n```\n````\n\n## Three [#three]\n";
  assert.deepEqual(lessonSections(src).map((x) => x.anchor), ["one", "two", "three"]);
});
