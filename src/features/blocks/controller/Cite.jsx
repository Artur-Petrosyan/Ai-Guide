import useCite from "../model/hooks/useCite.js";
import CiteView from "../ui/CiteView.jsx";

// <Cite id="cc-skills">The listing budget is 1% of the context window.</Cite> — children: the page's point, in our words.
const Cite = ({ id, children }) => {
  const props = useCite({ id });
  return <CiteView {...props} note={children} />;
};

export default Cite;
