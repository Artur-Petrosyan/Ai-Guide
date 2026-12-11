import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { safeNext } from "../utils/safeNext.js";

// Signing in: the form's state and what happens after (the page asked for, or the account page to change a
// temporary password). redirectTo: set when someone already signed in opens this page.
export default function useSignIn() {
  const { ta, errorText } = useTexts();
  const { available, user, signIn } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const next = safeNext(params.get("next"));

  async function onFinish({ login, password }) {
    setBusy(true);
    setError(null);
    try {
      const u = await signIn(login, password);
      navigate(u.mustChangePassword ? "/account" : next, { replace: true });
    } catch (e) {
      setError(e.code);
    } finally {
      setBusy(false);
    }
  }

  return {
    redirectTo: user ? (user.mustChangePassword ? "/account" : next) : null,
    noServer: available === false,
    error: error && errorText(error),
    busy,
    onFinish,
    ta,
  };
}
