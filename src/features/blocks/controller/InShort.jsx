import useInShort from "../model/hooks/useInShort.js";
import InShortView from "../ui/InShortView.jsx";

// <InShort>…markdown…</InShort>
const InShort = ({ children }) => {
  const props = useInShort();
  return <InShortView {...props}>{children}</InShortView>;
};

export default InShort;
