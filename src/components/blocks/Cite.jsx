import { Popover, Typography } from "antd";
import { ExportOutlined, ReadOutlined } from "@ant-design/icons";
import { useSettings } from "../../app/settings.jsx";
import { sourceById } from "../../content/sources.js";

const T = {
  en: { checked: "Checked", open: "Open the source", says: "What it says", missing: "Unknown source" },
  ru: { checked: "Проверено", open: "Открыть источник", says: "Что там сказано", missing: "Неизвестный источник" },
};

function SourceCard({ src, note, t }) {
  return (
    <div className="ag-cite-card">
      <div className="ag-cite-pub">{src.publisher}</div>
      <a href={src.url} target="_blank" rel="noreferrer" className="ag-cite-title">
        {src.title} <ExportOutlined />
      </a>
      {note && (
        <div className="ag-cite-note">
          <div className="ag-cite-label">{t.says}</div>
          {note}
        </div>
      )}
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t.checked}: {src.checked}
      </Typography.Text>
    </div>
  );
}

// A small source marker after a claim. Hover or click shows where the fact comes from.
// <Cite id="cc-skills">The listing budget is 1% of the context window.</Cite> — children: the page's point, in our words.
export function Cite({ id, children }) {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  const src = sourceById(id);
  if (!src) {
    return <sup className="ag-cite ag-cite-missing" title={`${t.missing}: ${id}`}>?</sup>;
  }
  return (
    <Popover content={<SourceCard src={src} note={children} t={t} />} trigger={["hover", "click"]} placement="top">
      <sup className="ag-cite">
        <button type="button" aria-label={`${t.open}: ${src.title}`}>
          <ReadOutlined />
        </button>
      </sup>
    </Popover>
  );
}

// The lesson's source list: <SourceList ids={["cc-skills", "skills-best-practices"]} />
export function SourceList({ ids }) {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  return (
    <ul className="src">
      {ids.map((id) => {
        const s = sourceById(id);
        if (!s) return <li key={id}>{t.missing}: {id}</li>;
        return (
          <li key={id}>
            <a href={s.url} target="_blank" rel="noreferrer">{s.title}</a> — {s.publisher}
            <span className="note"> · {t.checked} {s.checked}</span>
          </li>
        );
      })}
    </ul>
  );
}
