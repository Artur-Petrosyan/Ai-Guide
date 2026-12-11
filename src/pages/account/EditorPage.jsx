// /studio/new and /studio/:slug — write a lesson in Markdown, EN and RU, with a live preview.
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Alert, App, Button, Card, Col, Form, Input, Popconfirm, Row, Space, Spin, Tabs, Typography } from "antd";
import { api } from "../../app/api.js";
import { useAuth } from "../../app/auth.jsx";
import { useSettings } from "../../app/settings.jsx";
import { MarkdownView } from "../../components/community/MarkdownView.jsx";
import { errorText, ta } from "../../i18n/accountUi.js";
import { LessonImages } from "./LessonImages.jsx";
import { StatusTag } from "./StatusTag.jsx";

const STARTER = "# Title\n\nWhat the reader will learn, in two sentences.\n\n## A section\n\nText, a list:\n\n- one\n- two\n\n```python\nprint(\"code\")\n```\n";

export function EditorPage() {
  const { lang } = useSettings();
  const { user } = useAuth();
  const { message } = App.useApp();
  const { slug } = useParams();
  const isNew = !slug;
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [lesson, setLesson] = useState(isNew ? { status: "draft" } : null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const bodyEn = Form.useWatch("bodyEn", form);
  const bodyRu = Form.useWatch("bodyRu", form);
  const [tab, setTab] = useState("en");
  const cursor = useRef({}); // the last selection in each text: an image goes there

  // An image's Markdown, on a line of its own, where the cursor was in the open language (or at the end)
  function insertAtCursor(md) {
    const field = tab === "ru" ? "bodyRu" : "bodyEn";
    const value = form.getFieldValue(field) || "";
    const [start, end] = cursor.current[field] || [value.length, value.length];
    const before = value.slice(0, start);
    const after = value.slice(end);
    const pre = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const post = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : after ? "\n\n" : "\n";
    const text = pre + md + post;
    form.setFieldValue(field, before + text + after);
    cursor.current[field] = [start + text.length, start + text.length];
  }

  useEffect(() => {
    if (isNew) return;
    api("GET", `/lessons/${slug}`).then(({ lesson: l }) => {
      setLesson(l);
      form.setFieldsValue({ titleEn: l.titleEn, titleRu: l.titleRu, bodyEn: l.bodyEn, bodyRu: l.bodyRu });
    }, (e) => setError(e.code));
  }, [slug, isNew, form]);

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (e) {
      setError(e.code);
      return null;
    } finally {
      setBusy(false);
    }
  }

  const save = (values) => run(async () => {
    if (isNew) {
      const { lesson: l } = await api("POST", "/lessons", values);
      message.success(ta(lang, "saved"));
      navigate(`/studio/${l.slug}`, { replace: true });
    } else {
      const { slug: _, ...fields } = values;
      const { lesson: l } = await api("PUT", `/lessons/${slug}`, fields);
      setLesson(l);
      message.success(ta(lang, "saved"));
    }
  });
  const act = (name, done) => run(async () => {
    const { lesson: l } = await api("POST", `/lessons/${slug}/${name}`, {});
    setLesson((old) => ({ ...old, ...l }));
    message.success(ta(lang, done));
  });
  const remove = () => run(async () => {
    await api("DELETE", `/lessons/${slug}`);
    message.success(ta(lang, "deleted"));
    navigate("/studio", { replace: true });
  });

  if (!lesson && !error) return <Spin style={{ display: "block", margin: "64px auto" }} />;
  if (!lesson) return <div className="ag-page"><Alert type="error" showIcon title={errorText(lang, error)} /></div>;

  const isAdmin = user.role === "admin";
  const canDelete = !isNew && (isAdmin || lesson.status !== "published");
  const editorFor = (field, preview) => (
    <Row gutter={16}>
      <Col xs={24} lg={12}>
        <Form.Item name={field} rules={field === "bodyEn" ? [{ required: true, message: errorText(lang, "bodyEn_required") }] : []} extra={ta(lang, "markdownHelp")}>
          <Input.TextArea autoSize={{ minRows: 18, maxRows: 40 }} spellCheck className="ag-md-input"
            onSelect={(e) => { cursor.current[field] = [e.target.selectionStart, e.target.selectionEnd]; }} />
        </Form.Item>
      </Col>
      <Col xs={24} lg={12}>
        <div className="ag-md-preview" aria-label={ta(lang, "preview")}>
          <Typography.Text type="secondary">{ta(lang, "preview")}</Typography.Text>
          <MarkdownView text={preview} />
        </div>
      </Col>
    </Row>
  );

  return (
    <div className="ag-page ag-page-wide">
      <Card
        title={<Space>{isNew ? ta(lang, "newLesson") : lesson.titleEn}<StatusTag status={lesson.status} lang={lang} /></Space>}
        extra={<Button onClick={() => navigate("/studio")}>{ta(lang, "back")}</Button>}
      >
        {error && <Alert type="error" showIcon title={errorText(lang, error)} style={{ marginBottom: 16 }} />}
        {lesson.status === "published" && !isAdmin && <Alert type="info" showIcon title={ta(lang, "reviewNote")} style={{ marginBottom: 16 }} />}
        <Form form={form} layout="vertical" onFinish={save} requiredMark={false} initialValues={isNew ? { bodyEn: STARTER, bodyRu: "" } : undefined}>
          {isNew && (
            <Form.Item name="slug" label={ta(lang, "slug")} extra={ta(lang, "slugHelp")}
              rules={[{ required: true, pattern: /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/, message: errorText(lang, "slug_invalid") }]}>
              <Input placeholder="my-first-lesson" />
            </Form.Item>
          )}
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="titleEn" label={ta(lang, "titleEn")} rules={[{ required: true, message: errorText(lang, "titleEn_required") }, { max: 120 }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="titleRu" label={ta(lang, "titleRu")} rules={[{ max: 120 }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Tabs activeKey={tab} onChange={setTab} items={[
            { key: "en", label: ta(lang, "bodyEn"), forceRender: true, children: editorFor("bodyEn", bodyEn) },
            { key: "ru", label: ta(lang, "bodyRu"), forceRender: true, children: editorFor("bodyRu", bodyRu) },
          ]} />
          <LessonImages slug={isNew ? null : slug} lang={lang} onInsert={insertAtCursor} />
          <Space wrap>
            <Button type="primary" htmlType="submit" loading={busy}>{ta(lang, "save")}</Button>
            {!isNew && lesson.status === "draft" && <Button onClick={() => act("submit", "submitted")} disabled={busy}>{ta(lang, "submit")}</Button>}
            {!isNew && isAdmin && lesson.status !== "published" && <Button onClick={() => act("publish", "published")} disabled={busy}>{ta(lang, "publish")}</Button>}
            {!isNew && isAdmin && lesson.status === "published" && <Button onClick={() => act("unpublish", "draft")} disabled={busy}>{ta(lang, "unpublish")}</Button>}
            {canDelete && (
              <Popconfirm title={ta(lang, "deleteConfirm")} onConfirm={remove} okButtonProps={{ danger: true }}>
                <Button danger disabled={busy}>{ta(lang, "delete")}</Button>
              </Popconfirm>
            )}
          </Space>
        </Form>
      </Card>
    </div>
  );
}
