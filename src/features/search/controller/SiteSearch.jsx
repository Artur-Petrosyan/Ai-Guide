import useSiteSearch from "../model/hooks/useSiteSearch.js";
import SiteSearchView from "../ui/SiteSearchView.jsx";

// The site search in the header.
const SiteSearch = () => {
  const props = useSiteSearch();
  return <SiteSearchView {...props} />;
};

export default SiteSearch;
