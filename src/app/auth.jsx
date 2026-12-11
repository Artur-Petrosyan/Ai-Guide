// Who is signed in. `available` is false when the site runs without the server (then the sign-in button,
// the studio and community lessons are hidden, and the lessons work as before).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api.js";

const AuthContext = createContext(null);

// VITE_ACCOUNTS=off npm run build: a site for a static host, without the server: no sign-in, no request to /api.
const ACCOUNTS = import.meta.env.VITE_ACCOUNTS !== "off";

export function AuthProvider({ children }) {
  const [state, setState] = useState({ available: null, user: null });

  const refresh = useCallback(async () => {
    if (!ACCOUNTS) return setState({ available: false, user: null });
    try {
      const { user, serverDown } = await api("GET", "/auth/me");
      setState({ available: !serverDown, user });
    } catch {
      setState({ available: false, user: null }); // no server behind /api
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(() => ({
    ...state,
    refresh,
    async signIn(login, password) {
      const { user } = await api("POST", "/auth/login", { login, password });
      setState({ available: true, user });
      return user;
    },
    async signOut() {
      await api("POST", "/auth/logout", {});
      setState({ available: true, user: null });
    },
  }), [state, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
