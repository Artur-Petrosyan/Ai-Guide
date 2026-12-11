// /admin — users (add, role, disable, new temporary password) and all lessons (publish, unpublish).
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Alert, App, Button, Card, Form, Input, Modal, Select, Space, Table, Tabs, Tag, Typography } from "antd";
import { api } from "../../app/api.js";
import { useAuth } from "../../app/auth.jsx";
import { useSettings } from "../../app/settings.jsx";
import { errorText, ta } from "../../i18n/accountUi.js";
import { StatusTag, when } from "./StatusTag.jsx";

export function AdminPage() {
  const { lang } = useSettings();
  const { user: me } = useAuth();
  const { message } = App.useApp();
  const [users, setUsers] = useState(null);
  const [lessons, setLessons] = useState(null);
  const [error, setError] = useState(null);
  const [temp, setTemp] = useState(null); // { login, password } shown once
  const [form] = Form.useForm();

  const load = useCallback(() => {
    api("GET", "/users").then((d) => setUsers(d.users), (e) => setError(e.code));
    api("GET", "/lessons?scope=all").then((d) => setLessons(d.lessons), (e) => setError(e.code));
  }, []);
  useEffect(load, [load]);

  const call = async (fn) => {
    setError(null);
    try {
      await fn();
      load();
    } catch (e) {
      setError(e.code);
    }
  };

  const addUser = (values) => call(async () => {
    const r = await api("POST", "/users", values);
    form.resetFields();
    setTemp({ login: r.user.login, password: r.temporaryPassword });
  });
  const patch = (u, body) => call(async () => {
    await api("PATCH", `/users/${u.id}`, body);
    message.success(ta(lang, "saved"));
  });
  const reset = (u) => call(async () => {
    const r = await api("POST", `/users/${u.id}/reset`, {});
    setTemp({ login: u.login, password: r.temporaryPassword });
  });
  const lessonAction = (l, action) => call(async () => {
    await api("POST", `/lessons/${l.slug}/${action}`, {});
    message.success(ta(lang, action === "publish" ? "published" : "draft"));
  });

  const usersTab = (
    <>
      <Form form={form} layout="inline" onFinish={addUser} style={{ marginBottom: 16, rowGap: 8 }} initialValues={{ role: "author" }}>
        <Form.Item name="login" rules={[{ required: true, pattern: /^[a-z0-9._-]{3,32}$/, message: errorText(lang, "login_invalid") }]}>
          <Input placeholder={ta(lang, "login")} autoComplete="off" />
        </Form.Item>
        <Form.Item name="role">
          <Select style={{ width: 160 }} options={[{ value: "author", label: ta(lang, "roleAuthor") }, { value: "admin", label: ta(lang, "roleAdmin") }]} />
        </Form.Item>
        <Button type="primary" htmlType="submit">{ta(lang, "addUser")}</Button>
      </Form>
      <Table scroll={{ x: "max-content" }} rowKey="id" pagination={false} loading={!users} dataSource={users || []} columns={[
        { title: ta(lang, "login"), dataIndex: "login", render: (v, u) => <Space wrap>{v}{u.mustChangePassword && <Tag>{ta(lang, "mustChangeTag")}</Tag>}</Space> },
        { title: ta(lang, "role"), dataIndex: "role", render: (role, u) => (
          <Select size="small" value={role} style={{ width: 150 }} disabled={u.login === me.login}
            onChange={(v) => patch(u, { role: v })}
            options={[{ value: "author", label: ta(lang, "roleAuthor") }, { value: "admin", label: ta(lang, "roleAdmin") }]} />
        ) },
        { title: ta(lang, "status"), dataIndex: "disabled", render: (d) => (d ? <Tag color="red">{ta(lang, "disabled")}</Tag> : <Tag color="green">{ta(lang, "active")}</Tag>) },
        { title: ta(lang, "actions"), key: "actions", render: (_, u) => u.login !== me.login && (
          <Space wrap>
            <Button size="small" onClick={() => patch(u, { disabled: !u.disabled })}>{ta(lang, u.disabled ? "enable" : "disable")}</Button>
            <Button size="small" onClick={() => reset(u)}>{ta(lang, "resetPassword")}</Button>
          </Space>
        ) },
      ]} />
    </>
  );

  const title = (l) => (lang === "ru" && l.titleRu) || l.titleEn;
  const lessonsTab = (
    <Table scroll={{ x: "max-content" }} rowKey="slug" pagination={false} loading={!lessons} dataSource={lessons || []} columns={[
      { title: ta(lang, "title"), key: "title", render: (_, l) => <Link to={`/studio/${l.slug}`}>{title(l)}</Link> },
      { title: ta(lang, "author"), dataIndex: "author" },
      { title: ta(lang, "status"), dataIndex: "status", render: (s) => <StatusTag status={s} lang={lang} /> },
      { title: ta(lang, "updated"), dataIndex: "updatedAt", render: (v) => when(v, lang) },
      { title: ta(lang, "actions"), key: "actions", render: (_, l) => (
        l.status === "published"
          ? <Button size="small" onClick={() => lessonAction(l, "unpublish")}>{ta(lang, "unpublish")}</Button>
          : <Button size="small" type="primary" onClick={() => lessonAction(l, "publish")}>{ta(lang, "publish")}</Button>
      ) },
    ]} />
  );

  return (
    <div className="ag-page ag-page-wide">
      <Card title={ta(lang, "admin")}>
        {error && <Alert type="error" showIcon title={errorText(lang, error)} style={{ marginBottom: 16 }} />}
        <Tabs items={[{ key: "users", label: ta(lang, "users"), children: usersTab }, { key: "lessons", label: ta(lang, "lessons"), children: lessonsTab }]} />
      </Card>
      <Modal open={Boolean(temp)} title={ta(lang, "tempPasswordTitle")} onCancel={() => setTemp(null)}
        footer={<Button type="primary" onClick={() => setTemp(null)}>OK</Button>} destroyOnHidden>
        {temp && (
          <>
            <Typography.Paragraph>{ta(lang, "tempPasswordText")}</Typography.Paragraph>
            <Typography.Paragraph><b>{temp.login}</b></Typography.Paragraph>
            <Typography.Paragraph copyable code>{temp.password}</Typography.Paragraph>
          </>
        )}
      </Modal>
    </div>
  );
}
