// <Pill kind="cc">: a label after a heading or in text: kind "cc" (Claude Code), "oc" (OpenCode), "gen" (API), "cob" (accent), none
// (neutral).
const Pill = ({ kind, children }) => <span className={["pill", kind].filter(Boolean).join(" ")}>{children}</span>;

export default Pill;
