// The cache calculator: model and TTL, prefix size and number of requests; two bars and four numbers.
const CacheCalcView = ({ models, model, onModelChange, ttl, onTtlChange, prefix, onPrefixChange, requests, onRequestsChange, bars, stats, labels }) => (
  <div className="fig rot cachecalc" data-nosearch="">
    <div className="row">
      <label>{labels.model}{" "}
        <select value={model} onChange={(e) => onModelChange(e.target.value)} aria-label="model">
          {models.map((name, i) => <option key={name} value={i}>{name}</option>)}
        </select>
      </label>
      <label>TTL{" "}
        <select value={ttl} onChange={(e) => onTtlChange(e.target.value)} aria-label="TTL">
          <option value="5m">5 min</option>
          <option value="1h">1 h</option>
        </select>
      </label>
    </div>
    <div className="row">
      <label>{labels.prefix} <input type="number" min="0" step="1000" value={prefix} onChange={(e) => onPrefixChange(e.target.value)} /></label>
      <label>{labels.n} <input type="number" min="1" max="10000" value={requests} onChange={(e) => onRequestsChange(e.target.value)} /></label>
    </div>
    <div className="bar"><span>{labels.plainBar}</span><i style={{ width: bars.plain }} /></div>
    <div className="bar c"><span>{labels.cachedBar}</span><i style={{ width: bars.cached }} /></div>
    <div className="stats">
      <div><b>{stats.plain}</b><span>{labels.plain}</span></div>
      <div><b>{stats.cached}</b><span>{labels.cached}</span></div>
      <div><b>{stats.save}</b><span>{labels.save}</span></div>
      <div><b>{stats.even}</b><span>{labels.even}</span></div>
    </div>
    <p className="note">{labels.note}</p>
  </div>
);

export default CacheCalcView;
