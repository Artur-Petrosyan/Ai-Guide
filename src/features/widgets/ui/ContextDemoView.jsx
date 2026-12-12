import { Link } from "react-router";
import {
  CaretRightOutlined, CloudServerOutlined, DesktopOutlined, FileTextOutlined, FolderOpenOutlined, LeftOutlined,
  PauseOutlined, RightOutlined, RobotOutlined, StepBackwardOutlined, TeamOutlined, ThunderboltOutlined, ToolOutlined,
  UserOutlined,
} from "@ant-design/icons";
import "./contextDemo.css";

const ICONS = {
  user: UserOutlined, desktop: DesktopOutlined, robot: RobotOutlined, file: FileTextOutlined, tool: ToolOutlined,
  cloud: CloudServerOutlined, thunder: ThunderboltOutlined, team: TeamOutlined, folder: FolderOpenOutlined,
};

const fmt = (n) => n.toLocaleString("en-US");

// One window: a gauge (tokens used of the illustrative window) and the blocks it holds, newest at the bottom.
const WindowView = ({ title, note, blocks, tokens, before, size, labels, slotOf, kindLabel, listRef, className = "" }) => (
  <div className={`ag-cx-window ${className}`}>
    <div className="ag-cx-window-head">
      <b>{title}</b>
      {note && <span className="ag-cx-window-note">{note}</span>}
    </div>
    <div className="ag-cx-gauge" role="img" aria-label={`${fmt(tokens)} / ${fmt(size)} ${labels.tokens}`}>
      <div className="ag-cx-gauge-fill" style={{ width: `${Math.min(100, (tokens / size) * 100)}%` }} />
    </div>
    <div className="ag-cx-gauge-text">
      <b>~{fmt(tokens)}</b> / {fmt(size / 1000)}K {labels.tokens} · {labels.illustrative}
      {before != null && <span className="ag-cx-before"> · {labels.before}: ~{fmt(before)}</span>}
    </div>
    <ol className="ag-cx-blocks" ref={listRef}>
      {blocks.length === 0 && <li className="ag-cx-empty">{labels.empty}</li>}
      {blocks.map((blk) => (
        <li
          key={blk.id}
          className={`ag-cx-block ag-cx-s${slotOf[blk.kind]}${blk.fresh ? " is-fresh" : ""}${blk.reloaded ? " is-reloaded" : ""}`}
        >
          <span className="ag-cx-kind">{kindLabel[blk.kind]}</span>
          <Link to={blk.href} className="ag-cx-block-label">{blk.label}</Link>
          <span className="ag-cx-block-tokens">{fmt(blk.tokens)}</span>
        </li>
      ))}
    </ol>
  </div>
);

// The whole demo: controls and phases on top; the stage (what happens now, who takes part) on the left; your
// context window, and the subagent's while it works, on the right; the colour key below.
const ContextDemoView = (p) => {
  const { labels } = p;
  return (
    <section className="ag-cx" tabIndex={0} onKeyDown={p.onKey} aria-label={labels.title}>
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
      </div>

      <div className="ag-cx-main">
        <div className="ag-cx-stage">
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
                <p className="ag-cx-keys">{labels.keys}</p>
              </>
            )}
          </div>

          {p.prompt && (
            <div className="ag-cx-prompt">
              <UserOutlined /> <span>{labels.you}:</span> “{p.prompt}”
            </div>
          )}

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
                <Link key={a.id} to={a.href} className={`ag-cx-actor ag-cx-a-${a.id}${a.active ? " is-active" : ""}`}>
                  <span className="ag-cx-actor-name"><Icon /> {a.label}</span>
                  {a.parts.length > 0 && (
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
        </div>

        <div className={p.subState !== "none" ? "ag-cx-windows has-sub" : "ag-cx-windows"}>
          <WindowView
            title={labels.yours}
            blocks={p.main}
            tokens={p.mainTokens}
            before={p.beforeTokens}
            size={p.window}
            labels={labels}
            slotOf={p.slotOf}
            kindLabel={p.kindLabel}
            listRef={p.listRef}
          />
          {p.subState !== "none" && (
            <WindowView
              title={labels.sub}
              note={p.subState === "done" ? labels.subDone : null}
              blocks={p.sub}
              tokens={p.subTokens}
              size={p.window}
              labels={labels}
              slotOf={p.slotOf}
              kindLabel={p.kindLabel}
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
    </section>
  );
};

export default ContextDemoView;
