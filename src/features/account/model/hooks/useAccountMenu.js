import { useNavigate } from "react-router";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";

// The header's account button: hidden without the server; "Sign in" for a reader; for someone signed in, a menu
// with their lessons, the admin page (admins), the account and signing out.
export default function useAccountMenu() {
  const { ta } = useTexts();
  const { available, user, signOut } = useAuth();
  const navigate = useNavigate();
  if (!available) return { mode: "hidden" };
  if (!user) return { mode: "signIn", label: ta("signIn"), onSignIn: () => navigate("/signin") };
  const items = [
    !user.mustChangePassword && { key: "/studio", label: ta("studio") },
    !user.mustChangePassword && user.role === "admin" && { key: "/admin", label: ta("admin") },
    { key: "/account", label: ta("account") },
    { type: "divider" },
    { key: "signout", label: ta("signOut") },
  ].filter(Boolean);
  return {
    mode: "user",
    login: user.login,
    items,
    onItem: async (key) => {
      if (key === "signout") {
        await signOut();
        navigate("/");
      } else navigate(key);
    },
  };
}
