import useAdminPage from "../model/hooks/useAdminPage.js";
import AdminPageView from "../ui/AdminPageView.jsx";

// /admin
const AdminPage = () => {
  const props = useAdminPage();
  return <AdminPageView {...props} />;
};

export default AdminPage;
