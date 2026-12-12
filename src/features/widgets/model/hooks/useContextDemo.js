import { useCallback, useEffect, useRef, useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { PLATFORM_IDS, PLATFORMS } from "../data/contextDemoPlatforms.js";

const LABELS = {
  en: {
    title: "Inside the context window", agent: "Agent",
    play: "Play", pause: "Pause", back: "Back", next: "Next", restart: "From the start",
    step: (i, n) => (i ? `Step ${i} of ${n}` : `${n} steps`), speed: "Speed",
    full: "Full screen", exitFull: "Exit full screen",
    yours: "Your context window", sub: "The subagent's own window", subDone: "closed: only its report went back",
    before: "before compaction", tokens: "tokens", illustrative: "illustrative numbers",
    more: "Read about it", you: "You type", legend: "What each colour is",
    empty: "Empty: press Play", keys: "Keys: ← → to step, space to play or pause. Click any file or block to open it.",
    files: "Project files", filesHint: "Click a file to open it", example: "example project",
    panes: { stage: "What happens", context: "Context window", files: "Files" },
    close: "Close", blockNote: "This is what this block put into the context window (an example).",
  },
  ru: {
    title: "Внутри контекстного окна", agent: "Агент",
    play: "Пуск", pause: "Пауза", back: "Назад", next: "Вперёд", restart: "С начала",
    step: (i, n) => (i ? `Шаг ${i} из ${n}` : `Шагов: ${n}`), speed: "Скорость",
    full: "Во весь экран", exitFull: "Выйти из полноэкранного режима",
    yours: "Ваше контекстное окно", sub: "Собственное окно subagent", subDone: "закрыто: вернулся только отчёт",
    before: "до сжатия", tokens: "токенов", illustrative: "числа условные",
    more: "Подробнее", you: "Вы пишете", legend: "Что значит каждый цвет",
    empty: "Пусто: нажмите «Пуск»", keys: "Клавиши: ← → — шаг, пробел — пуск или пауза. Любой файл или блок открывается кликом.",
    files: "Файлы проекта", filesHint: "Нажмите на файл, чтобы открыть", example: "пример проекта",
    panes: { stage: "Что происходит", context: "Контекст", files: "Файлы" },
    close: "Закрыть", blockNote: "Вот что этот блок положил в контекстное окно (пример).",
  },
};

const SPEEDS = [0.5, 1, 2];
const pick = (o, lang) => (o && typeof o === "object" ? o[lang] ?? o.en : o);
// each agent's data, with lookups: a step's index by its id, a file by its path
const DATA = Object.fromEntries(PLATFORM_IDS.map((id) => {
  const D = PLATFORMS[id];
  return [id, { ...D, STEP_INDEX: Object.fromEntries(D.STEPS.map((s, i) => [s.id, i])), FILE_BY_PATH: Object.fromEntries(D.FILES.map((f) => [f.path, f])) }];
}));

// What both windows hold after step i: your window grows step by step (compaction replaces it with what reloads
// plus a summary); the subagent's window exists from its first step to its report.
function windowsAt(D, i, lang) {
  let main = [];
  let sub = [];
  let subState = "none"; // none | open | done
  const stale = (list) => list.map((blk) => ({ ...blk, fresh: false, reloaded: false }));
  D.STEPS.slice(0, i + 1).forEach((s, k) => {
    const fresh = k === i;
    const mark = (list) => list.map((blk) => ({ ...blk, label: pick(blk, lang), fresh }));
    if (s.compact) {
      const keep = new Set(s.compact.keep);
      main = stale(main).filter((blk) => keep.has(blk.id)).map((blk) => ({ ...blk, reloaded: fresh }));
      main = main.concat(mark(s.compact.add));
      sub = [];
      subState = "none";
      return;
    }
    main = stale(main).concat(s.add ? mark(s.add) : []);
    if (s.sub) {
      sub = stale(sub).concat(mark(s.sub));
      subState = "open";
    } else sub = stale(sub);
    if (s.subDone) subState = "done";
  });
  const total = (list) => list.reduce((n, blk) => n + blk.tokens, 0);
  return { main, sub, subState, mainTokens: total(main), subTokens: total(sub) };
}

// A file's state after step i, and whether this step changed it.
function fileStateAt(D, file, i) {
  let state = file.base || "disk";
  let changed = false;
  for (const [stepId, s] of file.events) {
    const at = D.STEP_INDEX[stepId];
    if (at <= i) {
      state = s;
      changed = at === i;
    }
  }
  return { state, changed };
}

// The file tree as rows: folders (a folder holding only one folder reads as one line: .claude/skills/refund-check/)
// and files with their state after step i.
function treeAt(D, i, lang) {
  const root = { folders: new Map(), files: [] };
  for (const f of D.FILES) {
    const parts = f.path.split("/");
    let node = root;
    parts.slice(0, -1).forEach((name, k) => {
      if (!node.folders.has(name)) node.folders.set(name, { name, path: parts.slice(0, k + 1).join("/"), folders: new Map(), files: [] });
      node = node.folders.get(name);
    });
    const { state, changed } = fileStateAt(D, f, i);
    node.files.push({ name: parts.at(-1), path: f.path, state, changed, stateLabel: pick(D.STATES[state], lang) });
  }
  const rows = [];
  const walk = (node, depth) => {
    for (const child of node.folders.values()) {
      let c = child;
      let name = c.name;
      while (c.files.length === 0 && c.folders.size === 1) {
        c = [...c.folders.values()][0];
        name = `${name}/${c.name}`;
      }
      rows.push({ kind: "folder", name: `${name}/`, path: c.path, depth });
      walk(c, depth + 1);
    }
    for (const file of node.files) rows.push({ kind: "file", depth, ...file });
  };
  walk(root, 0);
  return rows;
}

// The demo's state: which step is shown, whether it plays, how fast, what is open; and everything the view draws.
export default function useContextDemo() {
  // the agent is the site's own setting: the demo's buttons and the header's switch are the same choice
  const { lang, agent, setAgent } = useSettings();
  const [index, setIndex] = useState(-1); // -1: before the session starts
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [pane, setPane] = useState("stage"); // on a narrow screen: which column shows
  const [open, setOpen] = useState(null); // { type: "file", path } | { type: "block", id }
  const [hover, setHover] = useState(null); // file paths a hovered block came from
  const [full, setFull] = useState(false);
  const platform = PLATFORM_IDS.includes(agent) ? agent : PLATFORM_IDS[0];
  const D = DATA[platform];
  // an agent may word a few labels its own way (OpenCode: a finished subagent's session is idle, not closed)
  const labels = { ...(LABELS[lang] || LABELS.en), ...(D.LABELS?.[lang] || D.LABELS?.en) };
  const { STEPS, ACTORS, PHASES, PROMPT, KINDS, WINDOW, STATES, STATE_NOTES, TEXTS, FILE_BY_PATH } = D;
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const subRef = useRef(null);
  const last = STEPS.length - 1;

  const go = useCallback((i) => setIndex(Math.max(-1, Math.min(last, i))), [last]);
  const next = useCallback(() => setIndex((i) => Math.min(last, i + 1)), [last]);
  const back = useCallback(() => setIndex((i) => Math.max(-1, i - 1)), []);

  // another agent, chosen here or in the header: start again from the first step
  useEffect(() => {
    setPlaying(false);
    setOpen(null);
    setHover(null);
    setIndex(-1);
  }, [platform]);

  // autoplay: a longer text stays a little longer; stop at the end and while something is open
  useEffect(() => {
    if (!playing || open) return undefined;
    if (index >= last) {
      setPlaying(false);
      return undefined;
    }
    const s = STEPS[index];
    const words = s ? pick(s, lang)[1].split(/\s+/).length : 0;
    const ms = (index < 0 ? 700 : 2600 + words * 110) / speed;
    const t = setTimeout(next, ms);
    return () => clearTimeout(t);
  }, [playing, open, index, speed, last, lang, next, STEPS]);

  // keep the newest blocks in view
  useEffect(() => {
    for (const ref of [listRef, subRef]) {
      const el = ref.current;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [index]);

  // leaving the browser's full screen (Esc) leaves ours too
  useEffect(() => {
    const onChange = () => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const step = index >= 0 ? STEPS[index] : null;
  const w = windowsAt(D, index, lang);
  const beforeTokens = step?.compact ? windowsAt(D, index - 1, lang).mainTokens : null;
  const phaseOf = step ? step.phase : null;
  const firstOf = (phase) => STEPS.findIndex((s) => s.phase === phase);
  const promptSent = index >= STEPS.findIndex((s) => s.prompt);
  const lit = new Set(hover || []);

  const actors = ACTORS.map((a) => {
    const active = Boolean(step && step.actors.includes(a.id));
    const litParts = step?.parts?.[a.id];
    const parts = (a.parts ? pick(a.parts, lang) : []).map((p, k) => ({
      label: p,
      lit: active && Boolean(litParts?.includes(a.parts.en[k])),
    }));
    return { id: a.id, icon: a.icon, href: a.href, label: pick(a, lang), active, parts };
  });
  const actorLabel = (id) => pick(ACTORS.find((a) => a.id === id), lang);

  // what the viewer shows: a file (with its state now) or a block (what it put into the context)
  let viewer = null;
  if (open?.type === "file") {
    const f = FILE_BY_PATH[open.path];
    const { state } = fileStateAt(D, f, index);
    viewer = {
      title: f.path, state, stateLabel: pick(STATES[state], lang), note: pick(STATE_NOTES[state], lang),
      sections: [{ head: null, text: f.content }], href: f.href,
    };
  } else if (open?.type === "block") {
    const blk = [...w.main, ...w.sub].find((x) => x.id === open.id);
    if (blk) {
      // what the block put into the context as the run showed it; failing that, the files it came from
      const sections = TEXTS[blk.id] != null
        ? [{ head: null, text: pick(TEXTS[blk.id], lang) }]
        : (blk.files || []).map((p) => ({ head: p, text: FILE_BY_PATH[p].content }));
      viewer = { title: blk.label, kind: blk.kind, tokens: blk.tokens, note: labels.blockNote, sections, href: blk.href };
    }
  }

  const stop = () => setPlaying(false);
  // the viewer covers the demo: bring the demo's top into view (on a phone the page may be scrolled far below it)
  const show = (what) => {
    stop();
    setOpen(what);
    const el = rootRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return {
    labels,
    platforms: PLATFORM_IDS.map((id) => ({ id, name: PLATFORMS[id].name, on: id === platform })),
    // another agent: the same demo from its first step
    onPlatform: (id) => setAgent(id),
    rootRef,
    index,
    stepLabel: labels.step(Math.max(0, index + 1), STEPS.length),
    playing,
    atStart: index < 0,
    atEnd: index >= last,
    onPlay: () => {
      if (index >= last) setIndex(-1);
      setPlaying((p) => !p);
    },
    onBack: () => { stop(); back(); },
    onNext: () => { stop(); next(); },
    onRestart: () => { stop(); go(-1); },
    onKey: (e) => {
      if (open && e.key === "Escape") { setOpen(null); return; }
      if (full && e.key === "Escape") { setFull(false); return; }
      if (e.target.closest?.("button, a, input")) return; // they handle their own keys
      if (e.key === "ArrowRight") { e.preventDefault(); stop(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); stop(); back(); }
      else if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
    },
    speeds: SPEEDS,
    speed,
    onSpeed: setSpeed,
    full,
    // full screen: the demo covers the browser window; where the browser allows it, the whole screen too
    onFull: () => {
      if (full) {
        setFull(false);
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        return;
      }
      setFull(true);
      rootRef.current?.requestFullscreen?.().catch(() => {});
    },
    pane,
    onPane: setPane,
    phases: PHASES.map((p) => ({
      id: p.id, label: pick(p, lang), active: p.id === phaseOf,
      done: step ? firstOf(p.id) <= index && p.id !== phaseOf : false,
      onClick: () => { stop(); go(firstOf(p.id)); },
    })),
    // every step's caption: the view stacks them in one cell, so its height never changes between steps
    captions: STEPS.map((s) => ({
      phase: pick(PHASES.find((ph) => ph.id === s.phase), lang), title: pick(s, lang)[0], text: pick(s, lang)[1],
      href: s.href, blocked: Boolean(s.blocked),
    })),
    caption: step
      ? { phase: pick(PHASES.find((p) => p.id === step.phase), lang), title: pick(step, lang)[0], text: pick(step, lang)[1], href: step.href, blocked: Boolean(step.blocked) }
      : null,
    path: step ? step.path.map((id) => ({ id, label: actorLabel(id) })) : [],
    blocked: Boolean(step?.blocked),
    prompt: promptSent ? pick(PROMPT, lang) : null,
    actors,
    kinds: KINDS.map((k) => ({ id: k.id, slot: k.slot, label: pick(k, lang) })),
    slotOf: Object.fromEntries(KINDS.map((k) => [k.id, k.slot])),
    kindLabel: Object.fromEntries(KINDS.map((k) => [k.id, pick(k, lang)])),
    main: w.main.map((blk) => ({ ...blk, lit: Boolean(blk.files?.some((p) => lit.has(p))) })),
    sub: w.sub.map((blk) => ({ ...blk, lit: Boolean(blk.files?.some((p) => lit.has(p))) })),
    subState: w.subState,
    mainTokens: w.mainTokens,
    beforeTokens,
    subTokens: w.subTokens,
    window: WINDOW,
    listRef,
    subRef,
    tree: treeAt(D, index, lang).map((row) => ({ ...row, lit: row.kind === "file" && lit.has(row.path) })),
    onOpenFile: (path) => show({ type: "file", path }),
    onOpenBlock: (id) => show({ type: "block", id }),
    onHover: (paths) => setHover(paths && paths.length ? paths : null),
    viewer,
    onCloseViewer: () => setOpen(null),
  };
}
