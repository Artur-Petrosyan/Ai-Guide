import { Alert, Button, Card, Col, Form, Input, Popconfirm, Row, Space, Tabs, Typography } from "antd";
import StatusTagView from "../../../shared/ui/StatusTagView.jsx";

// The lesson editor: address (new lessons), titles, the text in EN and RU tabs with a live preview, the images,
// and the buttons. previews: { bodyEn, bodyRu } preview elements; images: the images panel.
const EditorPageView = ({ ta, rules, error, isNew, lessonTitle, status, statusLabel, isAdmin, canDelete, form, initialValues, tab, onTabChange, busy, onSelectText, onBack, onSave, onAction, onDelete, previews, images }) => {
  const editorFor = (field) => (
    <Row gutter={16}>
      <Col xs={24} lg={12}>
        <Form.Item name={field} rules={field === "bodyEn" ? [rules.bodyEn] : []} extra={ta("markdownHelp")}>
          <Input.TextArea autoSize={{ minRows: 18, maxRows: 40 }} spellCheck className="ag-md-input"
            onSelect={(e) => onSelectText(field, e)} />
        </Form.Item>
      </Col>
      <Col xs={24} lg={12}>
        <div className="ag-md-preview" aria-label={ta("preview")}>
          <Typography.Text type="secondary">{ta("preview")}</Typography.Text>
          {previews[field]}
        </div>
      </Col>
    </Row>
  );

  return (
    <div className="ag-page ag-page-wide">
      <Card
        title={<Space>{isNew ? ta("newLesson") : lessonTitle}<StatusTagView status={status} label={statusLabel} /></Space>}
        extra={<Button onClick={onBack}>{ta("back")}</Button>}
      >
        {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
        {status === "published" && !isAdmin && <Alert type="info" showIcon title={ta("reviewNote")} style={{ marginBottom: 16 }} />}
        <Form form={form} layout="vertical" onFinish={onSave} requiredMark={false} initialValues={initialValues}>
          {isNew && (
            <Form.Item name="slug" label={ta("slug")} extra={ta("slugHelp")} rules={[rules.slug]}>
              <Input placeholder="my-first-lesson" />
            </Form.Item>
          )}
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="titleEn" label={ta("titleEn")} rules={[rules.titleEn, { max: 120 }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="titleRu" label={ta("titleRu")} rules={[{ max: 120 }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Tabs activeKey={tab} onChange={onTabChange} items={[
            { key: "en", label: ta("bodyEn"), forceRender: true, children: editorFor("bodyEn") },
            { key: "ru", label: ta("bodyRu"), forceRender: true, children: editorFor("bodyRu") },
          ]} />
          {images}
          <Space wrap>
            <Button type="primary" htmlType="submit" loading={busy}>{ta("save")}</Button>
            {!isNew && status === "draft" && <Button onClick={() => onAction("submit", "submitted")} disabled={busy}>{ta("submit")}</Button>}
            {!isNew && isAdmin && status !== "published" && <Button onClick={() => onAction("publish", "published")} disabled={busy}>{ta("publish")}</Button>}
            {!isNew && isAdmin && status === "published" && <Button onClick={() => onAction("unpublish", "draft")} disabled={busy}>{ta("unpublish")}</Button>}
            {canDelete && (
              <Popconfirm title={ta("deleteConfirm")} onConfirm={onDelete} okButtonProps={{ danger: true }}>
                <Button danger disabled={busy}>{ta("delete")}</Button>
              </Popconfirm>
            )}
          </Space>
        </Form>
      </Card>
    </div>
  );
};

export default EditorPageView;
