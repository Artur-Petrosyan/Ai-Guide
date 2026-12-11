import { Alert, Button, Popconfirm, Space, Tag, Typography } from "antd";
import { DeleteOutlined, PictureOutlined } from "@ant-design/icons";

// The images panel of the editor: the rules, "Add images", and each image with its size, Insert and Delete.
const LessonImagesView = ({ ta, saved, accept, inputRef, busy, error, images, onPick, onFiles, onInsert, onDelete }) => (
  <section className="ag-lesson-images" aria-label={ta("images")}>
    <Typography.Title level={5}>{ta("images")}</Typography.Title>
    {!saved ? (
      <Typography.Paragraph type="secondary">{ta("imagesSaveFirst")}</Typography.Paragraph>
    ) : (
      <>
        <Typography.Paragraph type="secondary">{ta("imagesHelp")}</Typography.Paragraph>
        {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 12 }} />}
        <input ref={inputRef} type="file" accept={accept} multiple style={{ display: "none" }} onChange={(e) => onFiles([...e.target.files])} />
        <Button icon={<PictureOutlined />} loading={busy} onClick={onPick}>{ta("addImages")}</Button>
        {images.length > 0 && (
          <ul className="ag-image-list">
            {images.map((img) => (
              <li key={img.id}>
                <img src={img.url} alt="" width={img.width} height={img.height} loading="lazy" />
                <span className="ag-image-meta">
                  {img.meta}
                  {!img.public && <Tag>{ta("notPublicYet")}</Tag>}
                </span>
                <Space>
                  <Button size="small" onClick={() => onInsert(img)}>{ta("insert")}</Button>
                  <Popconfirm title={ta("imageDeleteConfirm")} onConfirm={() => onDelete(img)} okButtonProps={{ danger: true }}>
                    <Button size="small" danger icon={<DeleteOutlined />} aria-label={ta("delete")} />
                  </Popconfirm>
                </Space>
              </li>
            ))}
          </ul>
        )}
      </>
    )}
  </section>
);

export default LessonImagesView;
