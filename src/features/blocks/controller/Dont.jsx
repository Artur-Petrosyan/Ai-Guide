import useVerdictTitle from "../model/hooks/useVerdictTitle.js";
import VerdictView from "../ui/VerdictView.jsx";

// <Dont title="…">: how not to, inside <DoDont>.
const Dont = ({ title, children }) => {
  const heading = useVerdictTitle("dont", title);
  return <VerdictView kind="dont" title={heading}>{children}</VerdictView>;
};

export default Dont;
