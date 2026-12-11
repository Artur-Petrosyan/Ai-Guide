import { Navigate } from "react-router";
import useSignIn from "../model/hooks/useSignIn.js";
import SignInPageView from "../ui/SignInPageView.jsx";

// /signin
const SignInPage = () => {
  const { redirectTo, ...props } = useSignIn();
  if (redirectTo) return <Navigate to={redirectTo} replace />;
  return <SignInPageView {...props} />;
};

export default SignInPage;
