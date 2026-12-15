import useSettings from "../../settings/model/hooks/useSettings.js";

// <OnlyAgent agent="claude">…</OnlyAgent> (or "opencode"): a part of a shared lesson for one coding agent, shown when
// the header's agent switch is on that agent. Works around whole sections and inside a line. The search index follows
// it too (agentView in features/search/model/utils/searchSections.js).
const OnlyAgent = ({ agent, children }) => {
  const { agent: current } = useSettings();
  return current === agent ? children : null;
};

export default OnlyAgent;
