import useHomePage from "../model/hooks/useHomePage.js";
import HomePageView from "../ui/HomePageView.jsx";

// /
const HomePage = () => {
  const props = useHomePage();
  return <HomePageView {...props} />;
};

export default HomePage;
