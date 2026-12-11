import { Alert, Button, Card, Form, Input, Typography } from "antd";

// The sign-in form: login and password.
const SignInPageView = ({ noServer, error, busy, onFinish, ta }) => (
  <div className="ag-page ag-page-narrow">
    <Card title={ta("signIn")}>
      <Typography.Paragraph type="secondary">{ta("signInLead")}</Typography.Paragraph>
      {noServer && <Alert type="info" showIcon title={ta("noServer")} style={{ marginBottom: 16 }} />}
      {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
      <Form layout="vertical" onFinish={onFinish} requiredMark={false} disabled={noServer}>
        <Form.Item name="login" label={ta("login")} rules={[{ required: true }]}>
          <Input autoComplete="username" autoFocus />
        </Form.Item>
        <Form.Item name="password" label={ta("password")} rules={[{ required: true }]}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={busy} block>{ta("signIn")}</Button>
      </Form>
    </Card>
  </div>
);

export default SignInPageView;
