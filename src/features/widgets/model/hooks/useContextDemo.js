import { useCallback, useEffect, useRef, useState } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { ACTORS, KINDS, PHASES, PROMPT, STEPS, WINDOW } from "../data/contextDemo.js";

const LABELS = {
  en: {
    title: "Inside the context window",
    play: "Play", pause: "Pause", back: "Back", next: "Next", restart: "From the start",
    step: (i, n) => (i ? `Step ${i} of ${n}` : `${n} steps`), speed: "Speed",
    yours: "Your context window", before: "before compaction", sub: "The subagent's own window", subDone: "closed: only its report went back",
    tokens: "tokens", illustrative: "illustrative numbers",
    more: "Read about it", you: "You type", legend: "What each colour is",
    empty: "Empty: press Play",
    keys: "Keys: ← → to step, space to play or pause",
  },
  ru: {
    title: "Внутри контекстного окна",
    play: "Пуск", pause: "Пауза", back: "Назад", next: "Вперёд", restart: "С начала",
    step: (i, n) => (i ? `Шаг ${i} из ${n}` : `Шагов: ${n}`), speed: "Скорость",
    yours: "Ваше контекстное окно", before: "до сжатия", sub: "Собственное окно subagent", subDone: "закрыто: вернулся только отчёт",
    tokens: "токенов", illustrative: "числа условные",
    more: "Подробнее", you: "Вы пишете", legend: "Что значит каждый цвет",
    empty: "Пусто: нажмите «Пуск»",
    keys: "Клавиши: ← → — шаг, пробел — пуск или пауза",
  },
};

const SPEEDS = [0.5, 1, 2];
const pick = (o, lang) => o[lang] ?? o.en;

// What both windows hold after step i: your window grows step by step (compaction replaces it with what reloads
// plus a summary); the subagent's window exists from its first step to its report.
function windowsAt(i, lang) {
  let main = [];
  let sub = [];
  let subState = "none"; // none | open | done
  STEPS.slice(0, i + 1).forEach((s, k) => {
    const fresh = k === i;
    const mark = (list) => list.map((blk) => ({ ...blk, label: pick(blk, lang), fresh }));
    if (s.compact) {
      const keep = new Set(s.compact.keep);
      main = main.filter((blk) => keep.has(blk.id)).map((blk) => ({ ...blk, fresh: false, reloaded: fresh }));
      main = main.concat(mark(s.compact.add));
      sub = [];
      subState = "none";
      return;
    }
    if (s.add) main = main.map((blk) => ({ ...blk, fresh: false })).concat(mark(s.add));
    else main = main.map((blk) => ({ ...blk, fresh: false }));
    if (s.sub) {
      sub = sub.map((blk) => ({ ...blk, fresh: false })).concat(mark(s.sub));
      subState = "open";
    }
    if (s.subDone) subState = "done";
  });
  const total = (list) => list.reduce((n, blk) => n + blk.tokens, 0);
  return { main, sub, subState, mainTokens: total(main), subTokens: total(sub) };
}

// The demo's state: which step is shown, whether it plays, how fast; and everything the view draws for that step.
export default function useContextDemo() {
  const { lang } = useSettings();
  const labels = LABELS[lang] || LABELS.en;
  const [index, setIndex] = useState(-1); // -1: before the session starts
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const listRef = useRef(null);
  const subRef = useRef(null);
  const last = STEPS.length - 1;

  const go = useCallback((i) => setIndex(Math.max(-1, Math.min(last, i))), [last]);
  const next = useCallback(() => setIndex((i) => Math.min(last, i + 1)), [last]);
  const back = useCallback(() => setIndex((i) => Math.max(-1, i - 1)), []);

  // autoplay: a longer text stays a little longer; stop at the end
  useEffect(() => {
    if (!playing) return undefined;
    if (index >= last) {
      setPlaying(false);
      return undefined;
    }
    const s = STEPS[index];
    const words = s ? pick(s, lang)[1].split(/\s+/).length : 0;
    const ms = (index < 0 ? 900 : 3200 + words * 120) / speed;
    const t = setTimeout(next, ms);
    return () => clearTimeout(t);
  }, [playing, index, speed, last, lang, next]);

  // keep the newest blocks in view
  useEffect(() => {
    for (const ref of [listRef, subRef]) {
      const el = ref.current;
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [index]);

  const step = index >= 0 ? STEPS[index] : null;
  const w = windowsAt(index, lang);
  // on the compaction step, how full the window was just before it
  const beforeTokens = step?.compact ? windowsAt(index - 1, lang).mainTokens : null;
  const phaseOf = step ? step.phase : null;
  const firstOf = (phase) => STEPS.findIndex((s) => s.phase === phase);
  const promptSent = index >= STEPS.findIndex((s) => s.prompt);

  const actors = ACTORS.map((a) => {
    const active = Boolean(step && step.actors.includes(a.id));
    const lit = step?.parts?.[a.id];
    const parts = (a.parts ? pick(a.parts, lang) : []).map((p, k) => ({
      label: p,
      lit: active && (lit ? lit.includes(a.parts.en[k]) : false),
    }));
    return { id: a.id, icon: a.icon, href: a.href, label: pick(a, lang), active, parts };
  });
  const actorLabel = (id) => pick(ACTORS.find((a) => a.id === id), lang);

  return {
    labels,
    lang,
    index,
    count: STEPS.length,
    stepLabel: labels.step(Math.max(0, index + 1), STEPS.length),
    playing,
    atStart: index < 0,
    atEnd: index >= last,
    onPlay: () => {
      if (index >= last) setIndex(-1);
      setPlaying((p) => !p);
    },
    onBack: () => { setPlaying(false); back(); },
    onNext: () => { setPlaying(false); next(); },
    onRestart: () => { setPlaying(false); go(-1); },
    onKey: (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); setPlaying(false); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); setPlaying(false); back(); }
      else if (e.key === " ") { e.preventDefault(); setPlaying((p) => !p); }
    },
    speeds: SPEEDS,
    speed,
    onSpeed: setSpeed,
    phases: PHASES.map((p) => ({
      id: p.id, label: pick(p, lang), active: p.id === phaseOf,
      done: step ? firstOf(p.id) <= index && p.id !== phaseOf : false,
      onClick: () => { setPlaying(false); go(firstOf(p.id)); },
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
    main: w.main,
    sub: w.sub,
    subState: w.subState,
    mainTokens: w.mainTokens,
    beforeTokens,
    subTokens: w.subTokens,
    window: WINDOW,
    listRef,
    subRef,
  };
}
