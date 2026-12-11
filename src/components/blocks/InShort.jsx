import { BulbOutlined } from "@ant-design/icons";
import { useSettings } from "../../app/settings.jsx";

const T = {
  en: { title: "In short", examples: "Examples: how to and how not to" },
  ru: { title: "Коротко", examples: "Примеры: как надо и как не надо" },
};

// The first block of a lesson: what it is in one sentence, when to use it and when not, the smallest example,
// and a link to the worked examples further down (the section with the id "examples").
// Write the content as Markdown inside <InShort>…</InShort>.
export function InShort({ children }) {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  return (
    <aside className="ag-inshort">
      <div className="ag-inshort-head">
        <BulbOutlined /> <b>{t.title}</b>
        <a href="#examples">{t.examples} ↓</a>
      </div>
      {children}
    </aside>
  );
}
