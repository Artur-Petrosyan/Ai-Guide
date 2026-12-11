import { useState } from "react";
import { useNavigate } from "react-router";
import { App, Form } from "antd";
import { api } from "../../../../shared/model/utils/apiClient.js";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";

// The account page: who is signed in, and changing the password (after a temporary one, on to the studio).
export default function useAccountPage() {
  const { ta, errorText } = useTexts();
  const { user, refresh } = useAuth();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function onFinish({ current, next }) {
    setBusy(true);
    setError(null);
    try {
      await api("POST", "/auth/password", { current, next });
      message.success(ta("passwordChanged"));
      form.resetFields();
      const wasTemporary = user.mustChangePassword;
      await refresh();
      if (wasTemporary) navigate("/studio", { replace: true });
    } catch (e) {
      setError(e.code);
    } finally {
      setBusy(false);
    }
  }

  return {
    login: user.login,
    roleLabel: ta(user.role === "admin" ? "roleAdmin" : "roleAuthor"),
    mustChange: user.mustChangePassword,
    form,
    error: error && errorText(error),
    busy,
    onFinish,
    ta,
    tooShort: errorText("password_too_short"),
  };
}
