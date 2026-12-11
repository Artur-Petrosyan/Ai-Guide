import ImagePanelView from "./ImagePanelView.jsx";

// The image calculator: the two tiers drawn side by side, width and height, presets, tokens and cost.
const ImageCalcView = ({ big, panels, width, height, price, onWidthChange, onHeightChange, onPriceChange, presets, onPreset, stats, labels }) => (
  <div className={`fig rot imgcalc${big ? " big" : ""}`} data-nosearch="">
    <svg viewBox="0 0 520 270" aria-hidden="true">
      {panels.map(({ key, ...panel }) => <ImagePanelView key={key} {...panel} />)}
    </svg>
    <div className="row">
      <label>{labels.w} <input type="number" min="1" max="20000" value={width} onChange={(e) => onWidthChange(e.target.value)} /></label>
      <label>{labels.h} <input type="number" min="1" max="20000" value={height} onChange={(e) => onHeightChange(e.target.value)} /></label>
    </div>
    <div className="presets">
      {presets.map(({ size, label }) => (
        <button key={size} type="button" onClick={() => onPreset(size)}>
          {label}
        </button>
      ))}
    </div>
    <div className="stats">
      <div><b>{stats.std}</b><span>{labels.std}</span> · <span>{stats.stdSize}</span></div>
      <div><b>{stats.hi}</b><span>{labels.hi}</span> · <span>{stats.hiSize}</span></div>
      <div>
        <b>{stats.cost}</b><span>{labels.cost1}</span>
        <input type="number" min="0" step="0.5" value={price} onChange={(e) => onPriceChange(e.target.value)} aria-label="price per million input tokens" style={{ width: "4.5em" }} />
        <span>{labels.cost2}</span>
      </div>
    </div>
    {big && <p className="warn">{labels.warn}</p>}
    <p className="note">{labels.note}</p>
  </div>
);

export default ImageCalcView;
