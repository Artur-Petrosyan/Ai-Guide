// The images of a lesson in the editor: upload (the image goes into the text where the cursor is), insert again,
// delete. The server keeps them (server/images.js: checked by their bytes, without metadata).
import { useEffect, useRef, useState } from "react";
import { Alert, App, Button, Popconfirm, Space, Tag, Typography } from "antd";
import { DeleteOutlined, PictureOutlined } from "@ant-design/icons";
import { api, uploadImage } from "../../app/api.js";
import { errorText, ta } from "../../i18n/accountUi.js";

const ACCEPT = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_BYTES = 5 * 1024 * 1024;
const UNITS = { en: ["B", "KB", "MB"], ru: ["Б", "КБ", "МБ"] };
const sizeText = (n, lang) => {
  const [b, k, m] = UNITS[lang] || UNITS.en;
  return n < 1024 ? `${n} ${b}` : n < 1024 * 1024 ? `${Math.round(n / 1024)} ${k}` : `${(n / 1024 / 1024).toFixed(1)} ${m}`;
};
// "my screenshot (2).png" → "my screenshot (2)": the caption; brackets would end the Markdown alt text early
const captionOf = (name) => name.replace(/\.[^.]+$/, "").replace(/[[\]\\]/g, " ").trim() || "image";
export const imageMarkdown = (caption, url) => `![${caption}](${url})`;

export function LessonImages({ slug, lang, onInsert }) {
  const { message } = App.useApp();
  const [images, setImages] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  useEffect(() => {
    if (!slug) return;
    api("GET", `/lessons/${slug}/images`).then((d) => setImages(d.images), (e) => setError(e.code));
  }, [slug]);

  async function add(files) {
    setError(null);
    setBusy(true);
    try {
      for (const file of files) {
        // the same limits as the server, checked first so a wrong file isn't sent at all
        if (!ACCEPT.includes(file.type)) throw Object.assign(new Error(), { code: "image_type" });
        if (file.size > MAX_BYTES) throw Object.assign(new Error(), { code: "image_too_big" });
        const { image } = await uploadImage(slug, file);
        setImages((list) => [...(list || []), image]);
        onInsert(imageMarkdown(captionOf(file.name), image.url));
        message.success(ta(lang, "imageAdded"));
      }
    } catch (e) {
      setError(e.code || "error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove(image) {
    setError(null);
    try {
      await api("DELETE", `/images/${image.id}`);
      setImages((list) => list.filter((i) => i.id !== image.id));
    } catch (e) {
      setError(e.code);
    }
  }

  return (
    <section className="ag-lesson-images" aria-label={ta(lang, "images")}>
      <Typography.Title level={5}>{ta(lang, "images")}</Typography.Title>
      {!slug ? (
        <Typography.Paragraph type="secondary">{ta(lang, "imagesSaveFirst")}</Typography.Paragraph>
      ) : (
        <>
          <Typography.Paragraph type="secondary">{ta(lang, "imagesHelp")}</Typography.Paragraph>
          {error && <Alert type="error" showIcon title={errorText(lang, error)} style={{ marginBottom: 12 }} />}
          <input ref={input} type="file" accept={ACCEPT.join(",")} multiple style={{ display: "none" }} onChange={(e) => add([...e.target.files])} />
          <Button icon={<PictureOutlined />} loading={busy} onClick={() => input.current?.click()}>{ta(lang, "addImages")}</Button>
          {images?.length > 0 && (
            <ul className="ag-image-list">
              {images.map((img) => (
                <li key={img.id}>
                  <img src={img.url} alt="" width={img.width} height={img.height} loading="lazy" />
                  <span className="ag-image-meta">
                    {img.type.toUpperCase()} · {img.width}×{img.height} · {sizeText(img.size, lang)}
                    {!img.public && <Tag>{ta(lang, "notPublicYet")}</Tag>}
                  </span>
                  <Space>
                    <Button size="small" onClick={() => onInsert(imageMarkdown("image", img.url))}>{ta(lang, "insert")}</Button>
                    <Popconfirm title={ta(lang, "imageDeleteConfirm")} onConfirm={() => remove(img)} okButtonProps={{ danger: true }}>
                      <Button size="small" danger icon={<DeleteOutlined />} aria-label={ta(lang, "delete")} />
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
}
