import { useSettings } from "../../app/settings.jsx";

// The opening of a lesson: a one-line promise (the earlier handbook's chapter headline) and the lead paragraph.
export function Intro({ title, children }) {
  return (
    <div className="ag-intro">
      {title && <p className="ag-intro-title">{title}</p>}
      {children}
    </div>
  );
}

// Content for one code language only (the handbook's "Python edition" / "JS edition" blocks):
// shown when the Python/JS switch matches.
export function OnlyCode({ code, children }) {
  const { code: current } = useSettings();
  return current === code ? children : null;
}
