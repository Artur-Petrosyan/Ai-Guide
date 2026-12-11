import { Alert, Button, Card, Descriptions, Form, Input } from "antd";

// The account: login and role, and the form to change the password (new one twice, at least 12 characters).
const AccountPageView = ({ login, roleLabel, mustChange, form, error, busy, onFinish, ta, tooShort }) => (
  <div className="ag-page ag-page-narrow">
    <Card title={ta("account")}>
      <Descriptions column={1} size="small" items={[
        { key: "login", label: ta("login"), children: login },
        { key: "role", label: ta("role"), children: roleLabel },
      ]} />
    </Card>
    <Card title={ta("changePassword")} style={{ marginTop: 16 }}>
      {mustChange && <Alert type="warning" showIcon title={ta("mustChange")} style={{ marginBottom: 16 }} />}
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item name="current" label={ta("currentPassword")} rules={[{ required: true }]}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Form.Item name="next" label={ta("newPassword")} extra={ta("passwordRule")}
          rules={[{ required: true }, { min: 12, message: tooShort }, { max: 256 }]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item name="repeat" label={ta("repeatPassword")} dependencies={["next"]}
          rules={[{ required: true }, ({ getFieldValue }) => ({
            validator: (_, v) => (!v || v === getFieldValue("next") ? Promise.resolve() : Promise.reject(new Error(ta("passwordsDiffer")))),
          })]}>
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={busy}>{ta("changePassword")}</Button>
      </Form>
    </Card>
  </div>
);

export default AccountPageView;
