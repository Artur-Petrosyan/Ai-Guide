import { Outlet } from "react-router";
import AccountMenu from "../../account/controller/AccountMenu.jsx";
import SiteSearch from "../../search/controller/SiteSearch.jsx";
import SettingsBar from "../../settings/controller/SettingsBar.jsx";
import useAppLayout from "../model/hooks/useAppLayout.js";
import AppLayoutView from "../ui/AppLayoutView.jsx";

// The frame around every page; the router puts the page in <Outlet />.
const AppLayout = () => {
  const props = useAppLayout();
  return (
    <AppLayoutView
      {...props}
      search={<SiteSearch />}
      settings={<SettingsBar />}
      settingsCompact={<SettingsBar compact />}
      account={<AccountMenu />}
      page={<Outlet />}
    />
  );
};

export default AppLayout;
