import { useSettings } from "../../app/settings.jsx";

// Small lesson blocks. They keep the handbook's class names, so converted lessons and hand-written ones look alike.

export function Callout({ children }) {
  return <div className="callout">{children}</div>;
}

export function Note({ children }) {
  return <div className="note">{children}</div>;
}

// <DoDont><Do>…markdown list…</Do><Dont>…</Dont></DoDont>
const DD = { en: { do: "Do", dont: "Don’t" }, ru: { do: "Так", dont: "Не так" } };
export function DoDont({ children }) {
  return <div className="dd">{children}</div>;
}
export function Do({ title, children }) {
  const { lang } = useSettings();
  return (
    <div className="do">
      <h4>{title || DD[lang].do}</h4>
      {children}
    </div>
  );
}
export function Dont({ title, children }) {
  const { lang } = useSettings();
  return (
    <div className="dont">
      <h4>{title || DD[lang].dont}</h4>
      {children}
    </div>
  );
}

// Numbered steps with large numbers: wraps a markdown ordered list.
export function Steps({ children }) {
  return <div className="ag-steps">{children}</div>;
}

// A label after a heading or in text: kind "cc" (Claude Code), "gen" (API), "cob" (accent), none (neutral).
export function Pill({ kind, children }) {
  return <span className={["pill", kind].filter(Boolean).join(" ")}>{children}</span>;
}
