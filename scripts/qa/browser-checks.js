// Browser checks for every lesson (stage 3 of PLAN.md). Paste this file into the console of the running site
// (npm run dev → http://127.0.0.1:5180, any page), then run, for example:
//   await agQa.mobile()      // nothing in a lesson is wider than a 375 px phone
//   await agQa.contrast()    // text contrast in light and dark: 4.5:1 for text, 3:1 for labels in drawings
//   await agQa.switches()    // EN/RU × Python/JS: code tabs follow the switch; counts Russian words in EN pages
//   await agQa.players()     // a fingerprint of every step of every animation (compare with the old handbook)
// Each check opens the lessons one by one in a hidden frame and returns only what needs attention.
// Keep the Browser window visible: a hidden page slows its timers down.
// The checks change the reader's settings (language, code, theme) while they run and restore them at the end.
(() => {
  const SLUGS = [
    "how-to-use", "system-map", "api-map", "messages-api", "prompt-evals", "prompt-engineering", "tool-use", "rag",
    "thinking", "vision-pdf", "caching", "code-execution", "agent-loop", "context-window", "mcp", "claude-code",
    "memory", "skills", "subagents", "other-agents", "cheat-sheet", "best-practices", "python-js", "authoring",
  ];
  const KEYS = ["ag.lang", "ag.code", "ag.mode"];

  // waits on page changes, not on timers
  const until = (doc, test) => new Promise((resolve) => {
    if (test()) return resolve();
    const mo = new MutationObserver(() => { if (test()) { mo.disconnect(); resolve(); } });
    mo.observe(doc, { childList: true, subtree: true });
  });

  async function eachLesson({ width = 1100, settings = [{}], slugs = SLUGS }, visit) {
    const saved = Object.fromEntries(KEYS.map((k) => [k, localStorage.getItem(k)]));
    const out = {};
    try {
      for (const set of settings) {
        for (const [k, v] of Object.entries(set)) localStorage.setItem(`ag.${k}`, v);
        for (const slug of slugs) {
          const f = document.createElement("iframe");
          f.style.cssText = `position:fixed;left:-5000px;top:0;width:${width}px;height:900px`;
          document.body.append(f);
          await new Promise((r) => { f.onload = r; f.src = `/learn/${slug}`; });
          const d = f.contentDocument;
          await until(d, () => d.querySelector(".ag-prose h2"));
          const res = await visit(d, f.contentWindow, slug);
          if (res != null) out[[slug, ...Object.values(set)].join(":")] = res;
          f.remove();
        }
      }
    } finally {
      for (const [k, v] of Object.entries(saved)) (v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v));
    }
    return out;
  }

  const parse = (c) => {
    const m = String(c).match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const mix = (top, a, under) => ({ r: top.r * a + under.r * (1 - a), g: top.g * a + under.g * (1 - a), b: top.b * a + under.b * (1 - a), a: 1 });
  const lum = ({ r, g, b }) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hash = (s) => { let x = 5381; for (let i = 0; i < s.length; i++) x = (x * 33 + s.charCodeAt(i)) >>> 0; return x.toString(36); };

  // the same fingerprint works on the old handbook pages (selector ".player[data-player]")
  async function fingerprint(doc, win, selector = ".ag-prose .player") {
    const wait = () => new Promise((r) => setTimeout(() => win.requestAnimationFrame(() => r()), 50));
    const out = [];
    for (const p of doc.querySelectorAll(selector)) {
      const stage = p.firstElementChild;
      const steps = [];
      for (const dot of p.querySelectorAll(".dots button")) {
        dot.click();
        await wait();
        const parts = [];
        const tw = doc.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = tw.nextNode())) {
          const t = n.nodeValue.replace(/\s+/g, " ").trim();
          if (!t) continue;
          const el = n.parentElement;
          if (!el.getClientRects().length) continue;
          parts.push((el.closest(".off") ? "-" : el.closest(".lit") ? "*" : el.closest(".dim") ? "~" : "") + t);
        }
        const widths = [...stage.querySelectorAll(".ctx i[data-w]")].map((i) => i.style.width).join(",");
        const cap = (p.querySelector(".caps li.on")?.innerText || "").replace(/\s+/g, " ").trim();
        steps.push(hash(`${parts.join("|")}#${widths}#${cap}`));
      }
      out.push(steps.join(" "));
    }
    return out;
  }

  window.agQa = {
    fingerprint,

    players: () => eachLesson({ settings: [{ lang: "en" }, { lang: "ru" }] }, async (d, w) => {
      const fp = await fingerprint(d, w);
      return fp.length ? fp : null;
    }),

    mobile: () => eachLesson({ width: 375, settings: [{ lang: "en" }, { lang: "ru" }] }, (d, w) => {
      const vw = d.documentElement.clientWidth;
      const clipped = (el) => {
        for (let p = el.parentElement; p; p = p.parentElement) if (["auto", "scroll", "hidden"].includes(w.getComputedStyle(p).overflowX)) return true;
        return false;
      };
      const wide = [...d.querySelectorAll(".ag-prose *")]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width && r.right > vw + 1 && !clipped(el); })
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).split(" ")[0]}`);
      const page = d.documentElement.scrollWidth;
      return page > vw || wide.length ? { page, vw, wide: [...new Set(wide)].slice(0, 8) } : null;
    }),

    contrast: () => eachLesson({ settings: [{ mode: "dark" }, { mode: "light" }] }, (d, w) => {
      const SHAPES = ["rect", "path", "circle", "ellipse", "polygon"];
      const htmlBg = (el) => {
        const stack = [];
        for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
          const bg = parse(w.getComputedStyle(p).backgroundColor);
          if (bg && bg.a > 0) { stack.push(bg); if (bg.a >= 0.99) break; }
        }
        let out = parse(w.getComputedStyle(d.body).backgroundColor);
        for (const b of stack.reverse()) out = mix(b, b.a, out);
        return out;
      };
      // what is really painted under a drawing's label: the shapes at its centre point
      const svgBg = (el) => {
        const r = el.getBoundingClientRect();
        w.scrollTo(0, w.scrollY + r.top - 300);
        const q = el.getBoundingClientRect();
        const layers = [];
        for (const h of d.elementsFromPoint(q.left + q.width / 2, q.top + q.height / 2)) {
          if (h === el || h.closest?.("text")) continue;
          if (h.namespaceURI === "http://www.w3.org/2000/svg" && SHAPES.includes(h.tagName)) {
            const cs = w.getComputedStyle(h);
            const fill = parse(cs.fill);
            const a = (fill?.a ?? 0) * Number(cs.fillOpacity) * Number(cs.opacity);
            if (fill && a > 0.05) {
              layers.push([fill, a]);
              if (a > 0.99) return layers.reverse().reduce((u, [c, al]) => mix(c, al, u), fill);
            }
            continue;
          }
          if (h.namespaceURI !== "http://www.w3.org/2000/svg") return layers.reverse().reduce((u, [c, al]) => mix(c, al, u), htmlBg(h));
        }
        return htmlBg(el.ownerSVGElement || el);
      };
      const low = [];
      const tw = d.createTreeWalker(d.querySelector("main") || d.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = tw.nextNode())) {
        const t = n.nodeValue.trim();
        if (!t) continue;
        const el = n.parentElement;
        if (!el.getClientRects().length || el.closest(".off, .dim, .shiki, .ant-tooltip")) continue;
        const cs = w.getComputedStyle(el);
        const svg = el.namespaceURI === "http://www.w3.org/2000/svg";
        const fg = parse(svg ? cs.fill : cs.color);
        if (!fg || fg.a < 0.5) continue;
        const r = ratio(fg, svg ? svgBg(el) : htmlBg(el));
        if (r < (svg ? 3 : 4.5)) low.push(`${r.toFixed(2)} ${el.tagName.toLowerCase()} "${t.slice(0, 30)}"`);
      }
      return low.length ? [...new Set(low)].slice(0, 8) : null;
    }),

    switches: () => eachLesson({ settings: [{ lang: "en", code: "py" }, { lang: "en", code: "js" }, { lang: "ru", code: "py" }, { lang: "ru", code: "js" }] }, (d, w, slug) => {
      const art = d.querySelector(".ag-prose");
      const want = localStorage.getItem("ag.code") === "js" ? "JS" : "Python";
      const wrongTabs = [...art.querySelectorAll(".ag-code-tabs button[aria-pressed='true']")].filter((b) => b.textContent !== want).length;
      const russianInEn = localStorage.getItem("ag.lang") === "en" ? (art.innerText.match(/[А-Яа-яЁё]{4,}/g) || []).length : 0;
      return wrongTabs || russianInEn ? { wrongTabs, russianInEn } : null;
    }),
  };
  return "agQa ready: mobile(), contrast(), switches(), players()";
})();
