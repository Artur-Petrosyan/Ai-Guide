import useStudioPage from "../model/hooks/useStudioPage.js";
import StudioPageView from "../ui/StudioPageView.jsx";

// /studio
const StudioPage = () => {
  const props = useStudioPage();
  return <StudioPageView {...props} />;
};

export default StudioPage;
