import { Link } from "react-router";
import { Alert, Button, Card, Form, Input, Modal, Select, Space, Table, Tabs, Tag, Typography } from "antd";
import StatusTagView from "../../../shared/ui/StatusTagView.jsx";

// The admin page: a Users tab (add, role, disable, reset) and a Lessons tab (publish, unpublish), and the window
// with a temporary password.
const AdminPageView = ({ ta, loginRule, me, users, lessons, error, temp, onCloseTemp, form, lessonTitle, formatDate, onAddUser, onPatchUser, onResetPassword, onLessonAction }) => {
  const roles = [{ value: "author", label: ta("roleAuthor") }, { value: "admin", label: ta("roleAdmin") }];
  const usersTab = (
    <>
      <Form form={form} layout="inline" onFinish={onAddUser} style={{ marginBottom: 16, rowGap: 8 }} initialValues={{ role: "author" }}>
        <Form.Item name="login" rules={[loginRule]}>
          <Input placeholder={ta("login")} autoComplete="off" />
        </Form.Item>
        <Form.Item name="role">
          <Select style={{ width: 160 }} options={roles} />
        </Form.Item>
        <Button type="primary" htmlType="submit">{ta("addUser")}</Button>
      </Form>
      <Table scroll={{ x: "max-content" }} rowKey="id" pagination={false} loading={!users} dataSource={users || []} columns={[
        { title: ta("login"), dataIndex: "login", render: (v, u) => <Space wrap>{v}{u.mustChangePassword && <Tag>{ta("mustChangeTag")}</Tag>}</Space> },
        { title: ta("role"), dataIndex: "role", render: (role, u) => (
          <Select size="small" value={role} style={{ width: 150 }} disabled={u.login === me}
            onChange={(v) => onPatchUser(u, { role: v })}
            options={roles} />
        ) },
        { title: ta("status"), dataIndex: "disabled", render: (d) => (d ? <Tag color="red">{ta("disabled")}</Tag> : <Tag color="green">{ta("active")}</Tag>) },
        { title: ta("actions"), key: "actions", render: (_, u) => u.login !== me && (
          <Space wrap>
            <Button size="small" onClick={() => onPatchUser(u, { disabled: !u.disabled })}>{ta(u.disabled ? "enable" : "disable")}</Button>
            <Button size="small" onClick={() => onResetPassword(u)}>{ta("resetPassword")}</Button>
          </Space>
        ) },
      ]} />
    </>
  );

  const lessonsTab = (
    <Table scroll={{ x: "max-content" }} rowKey="slug" pagination={false} loading={!lessons} dataSource={lessons || []} columns={[
      { title: ta("title"), key: "title", render: (_, l) => <Link to={`/studio/${l.slug}`}>{lessonTitle(l)}</Link> },
      { title: ta("author"), dataIndex: "author" },
      { title: ta("status"), dataIndex: "status", render: (s) => <StatusTagView status={s} label={ta(s)} /> },
      { title: ta("updated"), dataIndex: "updatedAt", render: (v) => formatDate(v) },
      { title: ta("actions"), key: "actions", render: (_, l) => (
        l.status === "published"
          ? <Button size="small" onClick={() => onLessonAction(l, "unpublish")}>{ta("unpublish")}</Button>
          : <Button size="small" type="primary" onClick={() => onLessonAction(l, "publish")}>{ta("publish")}</Button>
      ) },
    ]} />
  );

  return (
    <div className="ag-page ag-page-wide">
      <Card title={ta("admin")}>
        {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
        <Tabs items={[{ key: "users", label: ta("users"), children: usersTab }, { key: "lessons", label: ta("lessons"), children: lessonsTab }]} />
      </Card>
      <Modal open={Boolean(temp)} title={ta("tempPasswordTitle")} onCancel={onCloseTemp}
        footer={<Button type="primary" onClick={onCloseTemp}>OK</Button>} destroyOnHidden>
        {temp && (
          <>
            <Typography.Paragraph>{ta("tempPasswordText")}</Typography.Paragraph>
            <Typography.Paragraph><b>{temp.login}</b></Typography.Paragraph>
            <Typography.Paragraph copyable code>{temp.password}</Typography.Paragraph>
          </>
        )}
      </Modal>
    </div>
  );
};

export default AdminPageView;
