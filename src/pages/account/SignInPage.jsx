import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import { Alert, Button, Card, Form, Input, Typography } from "antd";
import { useAuth } from "../../app/auth.jsx";
import { useSettings } from "../../app/settings.jsx";
import { errorText, ta } from "../../i18n/accountUi.js";

// Only local paths after signing in: "/studio", never "//evil.example" or "https://…".
const safeNext = (next) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/studio");

export function SignInPage() {
  const { lang } = useSettings();
  const { available, user, signIn } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.mustChangePassword ? "/account" : safeNext(params.get("next"))} replace />;

  async function onFinish({ login, password }) {
    setBusy(true);
    setError(null);
    try {
      const u = await signIn(login, password);
      navigate(u.mustChangePassword ? "/account" : safeNext(params.get("next")), { replace: true });
    } catch (e) {
      setError(e.code);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ag-page ag-page-narrow">
      <Card title={ta(lang, "signIn")}>
        <Typography.Paragraph type="secondary">{ta(lang, "signInLead")}</Typography.Paragraph>
        {available === false && <Alert type="info" showIcon title={ta(lang, "noServer")} style={{ marginBottom: 16 }} />}
        {error && <Alert type="error" showIcon title={errorText(lang, error)} style={{ marginBottom: 16 }} />}
        <Form layout="vertical" onFinish={onFinish} requiredMark={false} disabled={available === false}>
          <Form.Item name="login" label={ta(lang, "login")} rules={[{ required: true }]}>
            <Input autoComplete="username" autoFocus />
          </Form.Item>
          <Form.Item name="password" label={ta(lang, "password")} rules={[{ required: true }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={busy} block>{ta(lang, "signIn")}</Button>
        </Form>
      </Card>
    </div>
  );
}
