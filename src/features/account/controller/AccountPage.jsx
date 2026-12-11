import useAccountPage from "../model/hooks/useAccountPage.js";
import AccountPageView from "../ui/AccountPageView.jsx";

// /account
const AccountPage = () => {
  const props = useAccountPage();
  return <AccountPageView {...props} />;
};

export default AccountPage;
