import { Link } from "react-router";
import {
  CaretRightOutlined, CloseOutlined, CloudServerOutlined, DesktopOutlined, FileOutlined, FileTextOutlined,
  FolderOpenOutlined, FullscreenExitOutlined, FullscreenOutlined, LeftOutlined, PauseOutlined, RightOutlined,
  RobotOutlined, StepBackwardOutlined, TeamOutlined, ThunderboltOutlined, ToolOutlined, UserOutlined,
} from "@ant-design/icons";
import "./contextDemo.css";

const ICONS = {
  user: UserOutlined, desktop: DesktopOutlined, robot: RobotOutlined, file: FileTextOutlined, tool: ToolOutlined,
  cloud: CloudServerOutlined, thunder: ThunderboltOutlined, team: TeamOutlined, folder: FolderOpenOutlined,
};

const fmt = (n) => n.toLocaleString("en-US");

// One window: a gauge (tokens used of the illustrative window) and its blocks, newest at the bottom. Each block opens
// the viewer; hovering it lights up the files it came from.
const WindowView = ({ title, note, blocks, tokens, before, size, p, listRef, className = "" }) => (
  <div className={`ag-cx-window ${className}`}>
    <div className="ag-cx-window-head">
      <b>{title}</b>
      {note && <span className="ag-cx-window-note">{note}</span>}
    </div>
    <div className="ag-cx-gauge" role="img" aria-label={`${fmt(tokens)} / ${fmt(size)} ${p.labels.tokens}`}>
      <div className="ag-cx-gauge-fill" style={{ width: `${Math.min(100, (tokens / size) * 100)}%` }} />
    </div>
    <div className="ag-cx-gauge-text">
      <b>~{fmt(tokens)}</b> / {fmt(size / 1000)}K {p.labels.tokens} · {p.labels.illustrative}
      {before != null && <span className="ag-cx-before"> · {p.labels.before}: ~{fmt(before)}</span>}
    </div>
    <ol className="ag-cx-blocks" ref={listRef}>
      {blocks.length === 0 && <li className="ag-cx-empty">{p.labels.empty}</li>}
      {blocks.map((blk) => (
        <li key={blk.id}>
          <button
            type="button"
            className={`ag-cx-block ag-cx-s${p.slotOf[blk.kind]}${blk.fresh ? " is-fresh" : ""}${blk.reloaded ? " is-reloaded" : ""}${blk.lit ? " is-lit" : ""}`}
            onClick={() => p.onOpenBlock(blk.id)}
            onMouseEnter={() => p.onHover(blk.files)}
            onMouseLeave={() => p.onHover(null)}
            onFocus={() => p.onHover(blk.files)}
            onBlur={() => p.onHover(null)}
          >
            <span className="ag-cx-kind">{p.kindLabel[blk.kind]}</span>
            <span className="ag-cx-block-label">{blk.label}</span>
            <span className="ag-cx-block-tokens">{fmt(blk.tokens)}</span>
          </button>
        </li>
      ))}
    </ol>
  </div>
);

// The project's files: folders, and each file with what it is to the context right now.
const FilesView = ({ p }) => (
  <div className="ag-cx-files-inner">
    <div className="ag-cx-col-head">
      <b>{p.labels.files}</b> <span className="ag-cx-muted">· {p.labels.example}</span>
      <div className="ag-cx-muted ag-cx-small">{p.labels.filesHint}</div>
    </div>
    <ul className="ag-cx-tree">
      {p.tree.map((row) =>
        row.kind === "folder" ? (
          <li key={`d:${row.path}`} className="ag-cx-folder" style={{ paddingLeft: `${row.depth * 14 + 4}px` }}>
            <FolderOpenOutlined /> {row.name}
          </li>
        ) : (
          <li key={row.path}>
            <button
              type="button"
              className={`ag-cx-file st-${row.state}${row.changed ? " is-changed" : ""}${row.lit ? " is-lit" : ""}`}
              style={{ paddingLeft: `${row.depth * 14 + 4}px` }}
              onClick={() => p.onOpenFile(row.path)}
              onMouseEnter={() => p.onHover([row.path])}
              onMouseLeave={() => p.onHover(null)}
              title={row.stateLabel}
            >
              <span className="ag-cx-file-name"><FileOutlined /> {row.name}</span>
              <span className="ag-cx-file-state"><span className="ag-cx-dot" aria-hidden="true" />{row.stateLabel}</span>
            </button>
          </li>
        ),
      )}
    </ul>
  </div>
);

// The viewer: a file or a block, over the right side of the demo.
const ViewerView = ({ p }) => {
  const v = p.viewer;
  return (
    <div className="ag-cx-viewer-wrap" onClick={p.onCloseViewer}>
      <div className="ag-cx-viewer" role="dialog" aria-modal="true" aria-label={v.title} onClick={(e) => e.stopPropagation()}>
        <div className="ag-cx-viewer-head">
          <b className="ag-cx-viewer-title">{v.title}</b>
          <button type="button" className="ag-cx-btn" onClick={p.onCloseViewer} aria-label={p.labels.close} autoFocus>
            <CloseOutlined />
          </button>
        </div>
        <div className="ag-cx-viewer-meta">
          {v.state && <span className={`ag-cx-file-state st-${v.state}`}><span className="ag-cx-dot" aria-hidden="true" />{v.stateLabel}</span>}
          {v.kind && (
            <span className={`ag-cx-kind ag-cx-s${p.slotOf[v.kind]}`}>{p.kindLabel[v.kind]}</span>
          )}
          {v.tokens != null && <span className="ag-cx-muted">~{fmt(v.tokens)} {p.labels.tokens}</span>}
        </div>
        <p className="ag-cx-viewer-note">{v.note}</p>
        {v.sections.map((s, k) => (
          <div key={k} className="ag-cx-viewer-section">
            {s.head && <div className="ag-cx-viewer-file"><FileOutlined /> {s.head}</div>}
            <pre>{s.text}</pre>
          </div>
        ))}
        <Link to={v.href} className="ag-cx-more">{p.labels.more} →</Link>
      </div>
    </div>
  );
};

// The whole demo: controls and phases on top; the project's files, what happens now, and the context window(s) in
// three columns (tabs on a narrow screen); the colour key below; a viewer for whatever is clicked.
const ContextDemoView = (p) => {
  const { labels } = p;
  return (
    <section ref={p.rootRef} className={`ag-cx${p.full ? " is-full" : ""}`} tabIndex={0} onKeyDown={p.onKey} aria-label={labels.title}>
      <div className="ag-cx-bar">
        <div className="ag-cx-controls">
          <button type="button" className="ag-cx-btn" onClick={p.onRestart} disabled={p.atStart} aria-label={labels.restart} title={labels.restart}>
            <StepBackwardOutlined />
          </button>
          <button type="button" className="ag-cx-btn" onClick={p.onBack} disabled={p.atStart} aria-label={labels.back} title={labels.back}>
            <LeftOutlined />
          </button>
          <button type="button" className="ag-cx-btn ag-cx-play" onClick={p.onPlay} aria-label={p.playing ? labels.pause : labels.play}>
            {p.playing ? <PauseOutlined /> : <CaretRightOutlined />} {p.playing ? labels.pause : labels.play}
          </button>
          <button type="button" className="ag-cx-btn" onClick={p.onNext} disabled={p.atEnd} aria-label={labels.next} title={labels.next}>
            <RightOutlined />
          </button>
          <span className="ag-cx-step">{p.stepLabel}</span>
          <span className="ag-cx-speed" role="group" aria-label={labels.speed}>
            {p.speeds.map((s) => (
              <button key={s} type="button" className={s === p.speed ? "is-on" : ""} onClick={() => p.onSpeed(s)} aria-pressed={s === p.speed}>
                {s}×
              </button>
            ))}
          </span>
          <button type="button" className="ag-cx-btn" onClick={p.onFull} aria-label={p.full ? labels.exitFull : labels.full} title={p.full ? labels.exitFull : labels.full}>
            {p.full ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
          </button>
        </div>
        <ol className="ag-cx-phases">
          {p.phases.map((ph) => (
            <li key={ph.id}>
              <button type="button" onClick={ph.onClick} className={`${ph.active ? "is-active" : ""}${ph.done ? " is-done" : ""}`}>
                {ph.label}
              </button>
            </li>
          ))}
        </ol>
        <div className="ag-cx-tabs" role="tablist">
          {["stage", "context", "files"].map((id) => (
            <button key={id} type="button" role="tab" aria-selected={p.pane === id} className={p.pane === id ? "is-on" : ""} onClick={() => p.onPane(id)}>
              {labels.panes[id]}
            </button>
          ))}
        </div>
        {p.caption && p.pane !== "stage" && (
          <div className={`ag-cx-now${p.caption.blocked ? " is-blocked" : ""}`}>
            <span className="ag-cx-phase">{p.caption.phase}</span> {p.caption.title}
          </div>
        )}
      </div>

      <div className={`ag-cx-main pane-${p.pane}`}>
        <aside className="ag-cx-col ag-cx-files">
          <FilesView p={p} />
        </aside>

        <div className="ag-cx-col ag-cx-stage">
          <div className={`ag-cx-caption${p.caption?.blocked ? " is-blocked" : ""}`} aria-live="polite" key={p.index}>
            {p.caption ? (
              <>
                <span className="ag-cx-phase">{p.caption.phase}</span>
                <h3>{p.caption.title}</h3>
                <p>{p.caption.text}</p>
                <Link to={p.caption.href} className="ag-cx-more">{labels.more} →</Link>
              </>
            ) : (
              <>
                <h3>{labels.title}</h3>
                <p className="ag-cx-muted">{labels.keys}</p>
              </>
            )}
          </div>

          <div className="ag-cx-path" key={`path-${p.index}`}>
            {p.path.map((a, k) => (
              <span key={a.id} className="ag-cx-hop">
                {k > 0 && <span className={`ag-cx-arrow${p.blocked && k === p.path.length - 1 ? " is-blocked" : ""}`} aria-hidden="true" />}
                <span className="ag-cx-chip">{a.label}</span>
              </span>
            ))}
            {p.blocked && <span className="ag-cx-stop" aria-hidden="true">✕</span>}
          </div>

          <div className="ag-cx-actors">
            {p.actors.map((a) => {
              const Icon = ICONS[a.icon];
              return (
                <Link key={a.id} to={a.href} className={`ag-cx-actor${a.active ? " is-active" : ""}`}>
                  <span className="ag-cx-actor-name"><Icon /> {a.label}</span>
                  {a.active && a.parts.length > 0 && (
                    <span className="ag-cx-parts">
                      {a.parts.map((part) => (
                        <span key={part.label} className={`ag-cx-part${part.lit ? " is-lit" : ""}`}>{part.label}</span>
                      ))}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>

          {p.prompt && (
            <div className="ag-cx-prompt">
              <UserOutlined /> <span>{labels.you}:</span> “{p.prompt}”
            </div>
          )}
        </div>

        <div className={`ag-cx-col ag-cx-windows${p.subState !== "none" ? " has-sub" : ""}`}>
          <WindowView title={labels.yours} blocks={p.main} tokens={p.mainTokens} before={p.beforeTokens} size={p.window} p={p} listRef={p.listRef} />
          {p.subState !== "none" && (
            <WindowView
              title={labels.sub}
              note={p.subState === "done" ? labels.subDone : null}
              blocks={p.sub}
              tokens={p.subTokens}
              size={p.window}
              p={p}
              listRef={p.subRef}
              className={`ag-cx-subwin${p.subState === "done" ? " is-done" : ""}`}
            />
          )}
        </div>
      </div>

      <div className="ag-cx-legend" aria-label={labels.legend}>
        {p.kinds.map((k) => (
          <span key={k.id} className={`ag-cx-key ag-cx-s${k.slot}`}>
            <span className="ag-cx-swatch" aria-hidden="true" /> {k.label}
          </span>
        ))}
      </div>

      {p.viewer && <ViewerView p={p} />}
    </section>
  );
};

export default ContextDemoView;
