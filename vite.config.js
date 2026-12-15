import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import mdx from "@mdx-js/rollup";
import remarkGfm from "remark-gfm";
import remarkFrontmatter from "remark-frontmatter";
import remarkMdxFrontmatter from "remark-mdx-frontmatter";
import rehypeSlug from "rehype-slug";
import { rehypeCodeMeta, remarkHeadingId } from "./scripts/mdx-plugins.js";
import { buildSearchIndex } from "./scripts/build-search-index.mjs";
import { buildRecipesIndex } from "./scripts/build-recipes-index.mjs";
import { buildSourceUsage } from "./scripts/build-source-usage.mjs";
import { examplesPlugin } from "./scripts/examples-plugin.js";

// Rebuild the search index at startup and whenever a lesson or the lesson list changes.
function searchIndex() {
  return {
    name: "ai-guide-search-index",
    async buildStart() {
      await buildSearchIndex();
      buildRecipesIndex();
      await buildSourceUsage();
    },
    async handleHotUpdate({ file }) {
      if (/[\\/](content[\\/]lessons[\\/].*\.mdx|features[\\/]lessons[\\/]model[\\/]data[\\/]tracks\.js)$/.test(file)) {
        await buildSearchIndex();
        buildRecipesIndex();
        await buildSourceUsage();
      }
    },
  };
}

// When the AI Handbook server isn't running, answer quietly instead of a proxy error on every page: "who is signed in"
// gets { user: null, serverDown: true } (the site then hides signing in), anything else a JSON 503.
const apiProxy = {
  target: "http://127.0.0.1:5182",
  configure(proxy) {
    proxy.on("error", (_err, req, res) => {
      if (res.headersSent || !res.writeHead) return;
      const me = req.method === "GET" && req.url.startsWith("/api/auth/me");
      res.writeHead(me ? 200 : 503, { "content-type": "application/json" });
      res.end(JSON.stringify(me ? { user: null, serverDown: true } : { error: "no_server" }));
    });
  },
};

// MDX docs (mdxjs.com/docs/getting-started, Vite): with @vitejs/plugin-react, run @mdx-js/rollup
// in the "pre" phase and let the React plugin include .mdx files.
export default defineConfig({
  plugins: [
    searchIndex(),
    examplesPlugin(),
    {
      enforce: "pre",
      ...mdx({
        providerImportSource: "@mdx-js/react",
        remarkPlugins: [remarkGfm, remarkFrontmatter, remarkMdxFrontmatter, remarkHeadingId],
        // ids on headings for the table of contents ([#id] wins), and code-fence meta for code blocks
        rehypePlugins: [rehypeSlug, rehypeCodeMeta],
      }),
    },
    react({ include: /\.(jsx|js|mdx|md)$/ }),
  ],
  // One copy of React for the app and for @mdx-js/react: pre-bundle them together on the first dev start,
  // otherwise a late re-optimization can leave two React copies ("Invalid hook call").
  resolve: { dedupe: ["react", "react-dom"] },
  optimizeDeps: {
    include: [
      "react", "react-dom", "react-dom/client", "react/jsx-runtime", "react/jsx-dev-runtime", "@mdx-js/react",
      "react-router", "react-router/dom", "antd", "@ant-design/icons", "antd/locale/en_US", "antd/locale/ru_RU",
      "minisearch",
    ],
  },
  build: {
    // antd alone is ~670 KB minified (its own chunk, cached long-term); warn only above that
    chunkSizeWarningLimit: 800,
    rolldownOptions: {
      output: {
        // Separate long-lived vendor chunks (rolldown.rs: OutputOptions.codeSplitting).
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler|react-router)[\\/]/, priority: 30 },
            // Form, Table, Tabs, Descriptions and Popconfirm serve only the sign-in, studio and admin pages: leave them
            // out of the always-loaded antd chunk, so they load with those pages (readers never download them).
            {
              name: "antd",
              test: /node_modules[\\/](?!antd[\\/](es|lib)[\\/](form|table|tabs|descriptions|popconfirm)[\\/])(?!@rc-component[\\/](form|table|tabs)[\\/])(antd|@ant-design|@rc-component|rc-[\w-]+)[\\/]/,
              priority: 20,
            },
            // shiki and minisearch load on demand: keep them out of the always-loaded vendor chunk
            {
              name: "vendor",
              // and neither do react-markdown with its Markdown parser, github-slugger (the search of lessons by authors) and the
              // antd parts above (author pages only)
              test: /node_modules[\\/](?!(shiki|@shikijs|oniguruma-to-es|oniguruma-parser|regex|regex-recursion|regex-utilities|minisearch)[\\/])(?!(react-markdown|github-slugger|remark-[\w-]+|rehype-[\w-]+|micromark[\w-]*|mdast-[\w-]+|hast-[\w-]+|unist-[\w-]+|unified|vfile[\w-]*|property-information|html-url-attributes|devlop|bail|trough|is-plain-obj|decode-named-character-reference|character-entities[\w-]*|comma-separated-tokens|space-separated-tokens|ccount|zwitch|estree-util-[\w-]+|style-to-js|style-to-object|inline-style-parser|trim-lines|longest-streak|markdown-table|escape-string-regexp|async-validator)[\\/])(?!antd[\\/](es|lib)[\\/](form|table|tabs|descriptions|popconfirm)[\\/])(?!@rc-component[\\/](form|table|tabs)[\\/])/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
  // /api goes to the AI Handbook server (npm run server, port 5182): sign-in, users, uploaded lessons
  server: { port: 5180, strictPort: true, proxy: { "/api": apiProxy } },
  preview: { port: 5181, strictPort: true, proxy: { "/api": apiProxy } },
});
