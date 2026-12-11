import { useEffect, useRef, useState } from "react";
import { App } from "antd";
import { api, uploadImage } from "../../../../shared/model/utils/apiClient.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { IMAGE_TYPES, captionOf, imageMarkdown, imageProblem, sizeText } from "../utils/lessonImage.js";

// The images of a lesson in the editor: the list, uploading (each new image goes into the text where the cursor
// is: onInsert), inserting again, deleting. slug: null for a lesson not saved yet.
export default function useLessonImages({ slug, onInsert }) {
  const { lang, ta, errorText } = useTexts();
  const { message } = App.useApp();
  const [images, setImages] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!slug) return;
    api("GET", `/lessons/${slug}/images`).then((d) => setImages(d.images), (e) => setError(e.code));
  }, [slug]);

  async function onFiles(files) {
    setError(null);
    setBusy(true);
    try {
      for (const file of files) {
        const problem = imageProblem(file);
        if (problem) throw Object.assign(new Error(), { code: problem });
        const { image } = await uploadImage(slug, file);
        setImages((list) => [...(list || []), image]);
        onInsert(imageMarkdown(captionOf(file.name), image.url));
        message.success(ta("imageAdded"));
      }
    } catch (e) {
      setError(e.code || "error");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function onDelete(image) {
    setError(null);
    try {
      await api("DELETE", `/images/${image.id}`);
      setImages((list) => list.filter((i) => i.id !== image.id));
    } catch (e) {
      setError(e.code);
    }
  }

  return {
    ta,
    saved: Boolean(slug),
    accept: IMAGE_TYPES.join(","),
    inputRef,
    busy,
    error: error && errorText(error),
    images: (images || []).map((img) => ({ ...img, meta: `${img.type.toUpperCase()} · ${img.width}×${img.height} · ${sizeText(img.size, lang)}` })),
    onPick: () => inputRef.current?.click(),
    onFiles,
    onInsert: (img) => onInsert(imageMarkdown("image", img.url)),
    onDelete,
  };
}
