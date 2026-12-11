import { useState } from "react";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { isUploadedImage } from "../utils/uploadedImage.js";

// An image in an author's lesson: shown if it was uploaded to a lesson; otherwise — or if it failed to load
// (deleted since, or not visible to this reader) — its caption instead.
export default function useLessonImage({ src, alt }) {
  const { ta } = useTexts();
  const [failed, setFailed] = useState(false);
  const caption = alt || "image";
  if (!isUploadedImage(src)) return { mode: "blocked", caption, title: ta("imgBlocked") };
  if (failed) return { mode: "failed", caption };
  return { mode: "image", src, alt: alt || "", onError: () => setFailed(true) };
}
