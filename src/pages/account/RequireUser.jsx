// Pages only for signed-in users. Without the server: a note. Not signed in: the sign-in page, then back here.
// Signed in with a temporary password: the account page first.
import { Navigate, useLocation } from "react-router";
import { Alert, Spin } from "antd";
import { useAuth } from "../../app/auth.jsx";
import { useSettings } from "../../app/settings.jsx";
import { ta } from "../../i18n/accountUi.js";

export function RequireUser({ role, allowTemporary = false, children }) {
  const { available, user } = useAuth();
  const { lang } = useSettings();
  const location = useLocation();
  if (available === null) return <Spin style={{ display: "block", margin: "64px auto" }} />;
  if (!available) return <div className="ag-page"><Alert type="info" showIcon title={ta(lang, "noServer")} /></div>;
  if (!user) return <Navigate to={`/signin?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (user.mustChangePassword && !allowTemporary) return <Navigate to="/account" replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return children;
}
