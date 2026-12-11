import useVerdictTitle from "../model/hooks/useVerdictTitle.js";
import VerdictView from "../ui/VerdictView.jsx";

// <Do title="…">: how to do it, inside <DoDont>.
const Do = ({ title, children }) => {
  const heading = useVerdictTitle("do", title);
  return <VerdictView kind="do" title={heading}>{children}</VerdictView>;
};

export default Do;
