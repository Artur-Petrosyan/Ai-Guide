import AuthContext from "../model/authContext.js";
import useAuthState from "../model/hooks/useAuthState.js";

// Holds who is signed in, for the whole site.
const AuthProvider = ({ children }) => {
  const auth = useAuthState();
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
