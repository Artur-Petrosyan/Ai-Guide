import { Navigate } from "react-router";
import PageAlertView from "../../../shared/ui/PageAlertView.jsx";
import PageSpinView from "../../../shared/ui/PageSpinView.jsx";
import useRequireUser from "../model/hooks/useRequireUser.js";

// Pages only for signed-in users. Without the server: a note. Not signed in: the sign-in page, then back here.
// Signed in with a temporary password: the account page first.
const RequireUser = ({ role, allowTemporary, children }) => {
  const access = useRequireUser({ role, allowTemporary });
  if (access.state === "loading") return <PageSpinView />;
  if (access.state === "noServer") return <PageAlertView title={access.message} />;
  if (access.state === "redirect") return <Navigate to={access.to} replace />;
  return children;
};

export default RequireUser;
