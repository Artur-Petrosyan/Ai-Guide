import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useSettings } from "../../app/settings.jsx";
import { Markup, barSums } from "./Markup.jsx";

const L = {
  en: { prev: "Back", next: "Next", play: "Play", pause: "Pause", step: (i, n) => `Step ${i} of ${n}` },
  ru: { prev: "Назад", next: "Дальше", play: "Проиграть", pause: "Пауза", step: (i, n) => `Шаг ${i} из ${n}` },
};

// A drawing you step through. spec: { label, speed, stageClass, stage: [markup], caps: [[markup], …] }
// Behaviour matches the handbook player: Back/Next wrap around, Play stops on the last step,
// the dots jump to a step, ← → work when the player has focus.
export function Player({ spec }) {
  const { lang, code } = useSettings();
  const navigate = useNavigate();
  const t = L[lang] || L.en;
  const n = spec.caps.length;
  const [step, setStep] = useState(1);
  const [playing, setPlaying] = useState(false);
  const speed = Number(spec.speed || 2800);
  const box = useRef(null);

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      setStep((s) => {
        if (s >= n) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, speed);
    return () => clearInterval(id);
  }, [playing, n, speed]);

  const go = (s) => {
    setPlaying(false);
    setStep(s);
  };
  const prev = () => go(step > 1 ? step - 1 : n);
  const next = () => go(step < n ? step + 1 : 1);
  const toggle = () => {
    if (playing) return setPlaying(false);
    if (step >= n) setStep(1);
    return setPlaying(true);
  };

  const sums = useMemo(() => barSums(spec.stage, step), [spec.stage, step]);
  const label = typeof spec.label === "object" ? spec.label[lang] || spec.label.en : spec.label;

  return (
    <div
      className="player"
      ref={box}
      tabIndex={0}
      aria-label={label}
      onKeyDown={(e) => {
        if (e.target.closest("input, textarea, select")) return;
        if (e.key === "ArrowRight") {
          e.preventDefault();
          next();
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          prev();
        }
      }}
    >
      <div className={spec.stageClass || "stage"}>
        <Markup nodes={spec.stage} lang={lang} code={code} navigate={navigate} step={step} sums={sums} />
      </div>
      <div className="controls">
        <button type="button" className="prev" onClick={prev}>← {t.prev}</button>
        <button type="button" className="next" onClick={next}>{t.next} →</button>
        <button type="button" className="play" onClick={toggle}>{playing ? `❚❚ ${t.pause}` : `▶ ${t.play}`}</button>
        <div className="dots">
          {spec.caps.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={t.step(i + 1, n)}
              aria-current={i + 1 === step ? "step" : undefined}
              onClick={() => go(i + 1)}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
      <ol className="caps" aria-live="polite">
        {spec.caps.map((cap, i) => (
          <li key={i} className={i + 1 === step ? "on" : undefined}>
            <Markup nodes={cap} lang={lang} code={code} navigate={navigate} />
          </li>
        ))}
      </ol>
    </div>
  );
}
