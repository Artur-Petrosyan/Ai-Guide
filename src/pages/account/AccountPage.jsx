import { useState } from "react";
import { useNavigate } from "react-router";
import { Alert, App, Button, Card, Descriptions, Form, Input } from "antd";
import { api } from "../../app/api.js";
import { useAuth } from "../../app/auth.jsx";
import { useSettings } from "../../app/settings.jsx";
import { errorText, ta } from "../../i18n/accountUi.js";

export function AccountPage() {
  const { lang } = useSettings();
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
      message.success(ta(lang, "passwordChanged"));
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

  return (
    <div className="ag-page ag-page-narrow">
      <Card title={ta(lang, "account")}>
        <Descriptions column={1} size="small" items={[
          { key: "login", label: ta(lang, "login"), children: user.login },
          { key: "role", label: ta(lang, "role"), children: ta(lang, user.role === "admin" ? "roleAdmin" : "roleAuthor") },
        ]} />
      </Card>
      <Card title={ta(lang, "changePassword")} style={{ marginTop: 16 }}>
        {user.mustChangePassword && <Alert type="warning" showIcon title={ta(lang, "mustChange")} style={{ marginBottom: 16 }} />}
        {error && <Alert type="error" showIcon title={errorText(lang, error)} style={{ marginBottom: 16 }} />}
        <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="current" label={ta(lang, "currentPassword")} rules={[{ required: true }]}>
            <Input.Password autoComplete="current-password" />
          </Form.Item>
          <Form.Item name="next" label={ta(lang, "newPassword")} extra={ta(lang, "passwordRule")}
            rules={[{ required: true }, { min: 12, message: errorText(lang, "password_too_short") }, { max: 256 }]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="repeat" label={ta(lang, "repeatPassword")} dependencies={["next"]}
            rules={[{ required: true }, ({ getFieldValue }) => ({
              validator: (_, v) => (!v || v === getFieldValue("next") ? Promise.resolve() : Promise.reject(new Error(ta(lang, "passwordsDiffer")))),
            })]}>
            <Input.Password autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={busy}>{ta(lang, "changePassword")}</Button>
        </Form>
      </Card>
    </div>
  );
}
