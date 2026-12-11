// The attention widget: the circle of tokens with all links, a slider, and three numbers.
const AttentionWidgetView = ({ n, min, max, onCountChange, points, pairs, opacity, dotRadius, stats, labels }) => (
  <div className="fig rot" data-nosearch="">
    <svg viewBox="0 0 320 300" aria-hidden="true">
      {pairs.map(([i, j]) => (
        <line key={`${i}-${j}`} x1={points[i][0]} y1={points[i][1]} x2={points[j][0]} y2={points[j][1]} stroke="currentColor" strokeOpacity={opacity} strokeWidth="1" />
      ))}
      {points.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={dotRadius} className="cob" />)}
    </svg>
    <label>
      {labels.tokens} <input type="range" min={min} max={max} value={n} onChange={(e) => onCountChange(e.target.value)} aria-label="tokens" />
    </label>
    <div className="stats">
      <div><b>{stats.tokens}</b>{labels.n}</div>
      <div><b>{stats.links}</b>{labels.p}</div>
      <div><b>{stats.share}</b>{labels.s}</div>
    </div>
    <p className="note">{labels.note}</p>
  </div>
);

export default AttentionWidgetView;
