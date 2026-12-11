import { useLocation } from "react-router";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";

// May this page open? loading (no answer from the server yet), noServer, redirect (to sign in, to change a temporary
// password first, or home for the wrong role), or allowed.
export default function useRequireUser({ role, allowTemporary = false }) {
  const { available, user } = useAuth();
  const { ta } = useTexts();
  const { pathname } = useLocation();
  if (available === null) return { state: "loading" };
  if (!available) return { state: "noServer", message: ta("noServer") };
  if (!user) return { state: "redirect", to: `/signin?next=${encodeURIComponent(pathname)}` };
  if (user.mustChangePassword && !allowTemporary) return { state: "redirect", to: "/account" };
  if (role && user.role !== role) return { state: "redirect", to: "/" };
  return { state: "allowed" };
}
