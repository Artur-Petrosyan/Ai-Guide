import useSettings from "../../settings/model/hooks/useSettings.js";

// <OnlyCode code="py">…</OnlyCode>: content for one code language only (the handbook's "Python edition" / "JS edition"
// blocks), shown when the Python/JS switch matches.
const OnlyCode = ({ code, children }) => {
  const { code: current } = useSettings();
  return current === code ? children : null;
};

export default OnlyCode;
