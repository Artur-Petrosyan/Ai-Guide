import { createContext } from "react";

// Who is signed in (AuthProvider fills it, useAuth reads it).
const AuthContext = createContext(null);

export default AuthContext;
