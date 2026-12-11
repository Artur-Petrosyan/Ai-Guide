import { useContext } from "react";
import AuthContext from "../authContext.js";

// { available, user, refresh, signIn, signOut } anywhere inside <AuthProvider>.
export default function useAuth() {
  return useContext(AuthContext);
}
