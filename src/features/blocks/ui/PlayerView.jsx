import MarkupView from "./MarkupView.jsx";

// The step-by-step drawing: the stage, the controls (Back, Next, Play, a dot per step) and the captions.
const PlayerView = ({ label, stageClass, stage, caps, step, playing, sums, stepState, markup, labels, onPrev, onNext, onToggle, onGo, onKeyDown }) => (
  <div className="player" tabIndex={0} aria-label={label} onKeyDown={onKeyDown}>
    <div className={stageClass}>
      <MarkupView nodes={stage} {...markup} step={step} stepState={stepState} sums={sums} />
    </div>
    <div className="controls">
      <button type="button" className="prev" onClick={onPrev}>← {labels.prev}</button>
      <button type="button" className="next" onClick={onNext}>{labels.next} →</button>
      <button type="button" className="play" onClick={onToggle}>{playing ? `❚❚ ${labels.pause}` : `▶ ${labels.play}`}</button>
      <div className="dots">
        {caps.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={labels.stepOf(i + 1)}
            aria-current={i + 1 === step ? "step" : undefined}
            onClick={() => onGo(i + 1)}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </div>
    <ol className="caps" aria-live="polite">
      {caps.map((cap, i) => (
        <li key={i} className={i + 1 === step ? "on" : undefined}>
          <MarkupView nodes={cap} {...markup} />
        </li>
      ))}
    </ol>
  </div>
);

export default PlayerView;
