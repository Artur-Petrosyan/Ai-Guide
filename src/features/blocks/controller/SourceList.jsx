import useSourceList from "../model/hooks/useSourceList.js";
import SourceListView from "../ui/SourceListView.jsx";

// <SourceList ids={["cc-skills", "skills-best-practices"]} />
const SourceList = ({ ids }) => {
  const props = useSourceList({ ids });
  return <SourceListView {...props} />;
};

export default SourceList;
