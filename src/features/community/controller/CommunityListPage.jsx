import useCommunityList from "../model/hooks/useCommunityList.js";
import CommunityListView from "../ui/CommunityListView.jsx";

// /community
const CommunityListPage = () => {
  const props = useCommunityList();
  return <CommunityListView {...props} />;
};

export default CommunityListPage;
