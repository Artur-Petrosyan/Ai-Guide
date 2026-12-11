import useAccountMenu from "../model/hooks/useAccountMenu.js";
import AccountMenuView from "../ui/AccountMenuView.jsx";

// The account button in the header.
const AccountMenu = () => {
  const props = useAccountMenu();
  return <AccountMenuView {...props} />;
};

export default AccountMenu;
