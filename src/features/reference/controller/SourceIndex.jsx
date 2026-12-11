import useSourceIndex from "../model/hooks/useSourceIndex.js";
import SourceIndexView from "../ui/SourceIndexView.jsx";

// <SourceIndex />: every source of the guide on one page.
const SourceIndex = () => {
  const props = useSourceIndex();
  return <SourceIndexView {...props} />;
};

export default SourceIndex;
