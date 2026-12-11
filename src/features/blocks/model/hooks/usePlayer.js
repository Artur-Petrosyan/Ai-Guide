import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import { formattedBarSums, stepState } from "../utils/markupSteps.js";

const LABELS = {
  en: { prev: "Back", next: "Next", play: "Play", pause: "Pause", step: (i, n) => `Step ${i} of ${n}` },
  ru: { prev: "Назад", next: "Дальше", play: "Проиграть", pause: "Пауза", step: (i, n) => `Шаг ${i} из ${n}` },
};

// A drawing you step through. spec: { label, speed, stageClass, stage: [markup], caps: [[markup], …] }
// Behaviour matches the handbook player: Back/Next wrap around, Play stops on the last step,
// the dots jump to a step, ← → work when the player has focus.
export default function usePlayer({ spec }) {
  const { lang, code } = useSettings();
  const navigate = useNavigate();
  const labels = LABELS[lang] || LABELS.en;
  const total = spec.caps.length;
  const [step, setStep] = useState(1);
  const [playing, setPlaying] = useState(false);
  const speed = Number(spec.speed || 2800);

  useEffect(() => {
    if (!playing) return undefined;
    const id = setInterval(() => {
      setStep((s) => {
        if (s >= total) {
          setPlaying(false);
          return s;
        }
        return s + 1;
      });
    }, speed);
    return () => clearInterval(id);
  }, [playing, total, speed]);

  const go = (s) => {
    setPlaying(false);
    setStep(s);
  };
  const prev = () => go(step > 1 ? step - 1 : total);
  const next = () => go(step < total ? step + 1 : 1);
  const toggle = () => {
    if (playing) return setPlaying(false);
    if (step >= total) setStep(1);
    return setPlaying(true);
  };
  const onKeyDown = (e) => {
    if (e.target.closest("input, textarea, select")) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      next();
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      prev();
    }
  };

  const sums = useMemo(() => formattedBarSums(spec.stage, step, lang), [spec.stage, step, lang]);
  const label = typeof spec.label === "object" ? spec.label[lang] || spec.label.en : spec.label;

  return {
    label,
    stageClass: spec.stageClass || "stage",
    stage: spec.stage,
    caps: spec.caps,
    step,
    playing,
    sums,
    stepState,
    markup: { lang, code, navigate },
    labels: { prev: labels.prev, next: labels.next, play: labels.play, pause: labels.pause, stepOf: (i) => labels.step(i, total) },
    onPrev: prev,
    onNext: next,
    onToggle: toggle,
    onGo: go,
    onKeyDown,
  };
}
